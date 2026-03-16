import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, FileText, Wallet, AlertTriangle } from "lucide-react";

import { OwnerLayout } from "@/components/layout/OwnerLayout";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { formatCurrencyKRW, getMonthLabel } from "@/features/payroll/mockPayroll";
import { formatHalfHour } from "@/features/payroll/formatHours";
import { supabase } from "@/integrations/supabase/client";
import { useOwnerBusiness } from "@/hooks/useOwnerBusiness";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addMonths, format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { PayslipDialog } from "@/components/payroll/PayslipDialog";
import { ko } from "date-fns/locale";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function buildRecentMonths(base: Date, count = 6): Date[] {
  const out: Date[] = [];
  const d = new Date(base);
  d.setDate(1);
  for (let i = 0; i < count; i++) {
    out.push(new Date(d));
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

export function OwnerEmployeePayrollPage() {
  const navigate = useNavigate();
  const { employeeId } = useParams();
  const queryClient = useQueryClient();
  const { businessId } = useOwnerBusiness();
  const { toast } = useToast();

  const now = new Date();
  const months = useMemo(() => buildRecentMonths(now, 6), []);

  const [selectedMonthDate, setSelectedMonthDate] = useState<Date>(new Date(now.getFullYear(), now.getMonth(), 1));

  const monthDate = useMemo(() => {
    return format(new Date(selectedMonthDate.getFullYear(), selectedMonthDate.getMonth(), 1), "yyyy-MM-dd");
  }, [selectedMonthDate]);

  const { data: employees = [], isLoading } = useQuery({
    queryKey: ["payroll", "month-summary", businessId, monthDate],
    enabled: !!businessId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_payroll_month_summary", {
        _business_id: businessId,
        _month: monthDate,
      });
      if (error) throw error;
      return (data ?? []) as Array<{
        worker_id: string;
        display_name: string;
        role_label: string;
        work_hours: number;
        base_pay: number;
        holiday_pay: number;
        total_pay: number;
        bank_name: string;
        account_number_masked: string;
        status: "confirmed" | "pending";
        review_required: boolean;
        incomplete_log_days: number;
      }>;
    },
  });

  const employee = useMemo(() => employees.find((e) => e.worker_id === employeeId), [employees, employeeId]);
  const isConfirmed = employee?.status === "confirmed";

  const monthStart = useMemo(
    () => format(new Date(selectedMonthDate.getFullYear(), selectedMonthDate.getMonth(), 1), "yyyy-MM-dd"),
    [selectedMonthDate]
  );
  const monthEndExclusive = useMemo(() => {
    const end = addMonths(new Date(selectedMonthDate.getFullYear(), selectedMonthDate.getMonth(), 1), 1);
    return format(end, "yyyy-MM-dd");
  }, [selectedMonthDate]);

  const { data: timeLogs = [] } = useQuery({
    queryKey: ["attendance", "time-logs", businessId, employeeId, monthStart],
    enabled: !!businessId && !!employeeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_time_logs" as any)
        .select("work_date, clock_in_time, clock_out_time")
        .eq("business_id", businessId)
        .eq("worker_id", employeeId)
        .gte("work_date", monthStart)
        .lt("work_date", monthEndExclusive)
        .order("work_date", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as Array<{
        work_date: string;
        clock_in_time: string | null;
        clock_out_time: string | null;
      }>;
    },
  });

  const hoursByDate = useMemo(() => {
    const parseTimeToMinutes = (t: string) => {
      const [hh, mm, ss] = t.split(":");
      const h = Number(hh ?? 0);
      const m = Number(mm ?? 0);
      const s = Number(ss ?? 0);
      return h * 60 + m + s / 60;
    };

    const calcNetHours = (inTime: string, outTime: string) => {
      const inMin = parseTimeToMinutes(inTime);
      const outMin = parseTimeToMinutes(outTime);
      const total = Math.max(0, (outMin - inMin) / 60);
      const breakHours = total >= 8 ? 1 : total >= 4 ? 0.5 : 0;
      const net = Math.max(0, total - breakHours);
      // keep consistent with payroll rounding
      return Math.floor(net * 2) / 2;
    };

    const map: Record<string, number> = {};
    for (const l of timeLogs) {
      if (!l.clock_in_time || !l.clock_out_time) continue;
      map[l.work_date] = calcNetHours(l.clock_in_time, l.clock_out_time);
    }
    return map;
  }, [timeLogs]);

  const reviewDates = useMemo(() => {
    const set = new Set<string>();
    for (const l of timeLogs) {
      if (!l.clock_in_time || !l.clock_out_time) set.add(l.work_date);
    }
    return set;
  }, [timeLogs]);

  const reviewCount = useMemo(() => {
    // prefer backend count if present
    if (typeof employee?.incomplete_log_days === "number") return employee.incomplete_log_days;
    return reviewDates.size;
  }, [employee?.incomplete_log_days, reviewDates.size]);

  const fakeAccountNumber = useMemo(() => {
    const seed = (employee?.worker_id ?? "").replace(/-/g, "").slice(0, 10);
    const digits = (seed + "0000000000").replace(/[^0-9]/g, "1");
    const a = digits.slice(0, 3);
    const b = digits.slice(3, 6);
    const c = digits.slice(6, 13).padEnd(7, "2");
    return `${a}-${b}-${c}`;
  }, [employee?.worker_id]);

  const [payslipOpen, setPayslipOpen] = useState(false);
  const [confirmToggling, setConfirmToggling] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editDate, setEditDate] = useState<Date | null>(null);
  const [editIn, setEditIn] = useState<string>("");
  const [editOut, setEditOut] = useState<string>("");
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditForDate = (date: Date) => {
    const key = format(date, "yyyy-MM-dd");
    const row = timeLogs.find((l) => l.work_date === key);
    setEditDate(date);
    setEditIn(row?.clock_in_time ? String(row.clock_in_time).slice(0, 5) : "");
    setEditOut(row?.clock_out_time ? String(row.clock_out_time).slice(0, 5) : "");
    setEditOpen(true);
  };

  if (!employee) {
    return (
      <OwnerLayout title="급여 정산" showBusinessSelector={false}>
        <div className="px-4 py-6">
          <p className="text-sm text-muted-foreground">
            {isLoading ? "급여 데이터를 불러오는 중…" : "직원 정보를 찾을 수 없어요."}
          </p>
          <button
            onClick={() => navigate("/owner/payroll")}
            className="mt-4 inline-flex items-center gap-2 text-primary text-sm font-semibold"
          >
            <ChevronLeft className="w-4 h-4" />
            돌아가기
          </button>
        </div>
      </OwnerLayout>
    );
  }

  const payroll = {
    workHours: employee.work_hours,
    basePay: employee.base_pay,
    holidayPay: employee.holiday_pay,
    totalPay: employee.total_pay,
  };

  return (
    <OwnerLayout
      title=""
      showBusinessSelector={false}
      showChatButton={false}
      headerBottom={
        <div className="px-2 pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="-ml-1 flex size-8 items-center justify-center rounded-full hover:bg-muted transition-colors"
                aria-label="뒤로가기"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h1 className="text-base font-bold text-foreground truncate">{employee.display_name}</h1>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[10px] font-semibold",
                  isConfirmed
                    ? "bg-muted text-foreground"
                    : employee?.review_required
                      ? "bg-destructive/10 text-destructive"
                      : "bg-primary/10 text-primary"
                )}
              >
                {isConfirmed ? "확정됨" : employee?.review_required ? "검토필요" : "정산전"}
              </span>
              <p className="text-[11px] text-muted-foreground truncate">{employee.role_label}</p>
            </div>
          </div>
        </div>
      }
    >
      <div className="px-4 py-4 space-y-4">
        {/* 안내문 (달력 상단) */}
        {employee?.review_required ? (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-destructive/10 text-destructive text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-[1px]" />
            <p>
              출퇴근 기록이 불완전한 날이 {reviewCount}일 있어요. 빨간 동그라미로 표시된 기록을 확인 후 정산해 주세요.
            </p>
          </div>
        ) : null}

        {/* Calendar (6개월 범위 내) */}
        <section className="bg-card rounded-2xl p-3 border border-border soft-shadow">
          <Calendar
            mode="single"
            month={selectedMonthDate}
            onDayClick={(date) => openEditForDate(date)}
            onMonthChange={(m) => {
              // keep within the available 6 months
              const oldest = months[months.length - 1];
              const newest = months[0];
              const normalized = new Date(m.getFullYear(), m.getMonth(), 1);
              if (normalized < new Date(oldest.getFullYear(), oldest.getMonth(), 1)) return;
              if (normalized > new Date(newest.getFullYear(), newest.getMonth(), 1)) return;
              setSelectedMonthDate(normalized);
            }}
            fromMonth={months[months.length - 1]}
            toMonth={months[0]}
            showOutsideDays={false}
            locale={ko}
            classNames={{
              // 요일: 일(빨강) / 토(파랑)
              head_row:
                "mx-auto flex w-fit [&>th:first-child]:text-destructive [&>th:last-child]:text-primary",
              // 주간 구분선
              row: "mx-auto flex w-fit mt-2 border-b border-border pb-2 last:border-b-0",
              // 표 자체도 가운데 정렬
              table: "mx-auto w-auto border-collapse space-y-1",
              // 오늘: 기본과 동일하게(강조 제거)
              day_today: "bg-transparent text-foreground",
            }}
            className="mx-auto"
            components={{
              DayContent: ({ date, ...p }: any) => {
                const key = format(date, "yyyy-MM-dd");
                const h = hoursByDate[key];
                const dow = date.getDay();
                const isWeekendSunday = dow === 0;
                const isWeekendSaturday = dow === 6;
                const isReview = reviewDates.has(key);
                return (
                  <div className="flex flex-col items-center leading-none" {...p}>
                    <div className="relative w-5 h-5 flex items-center justify-center">
                      {isReview ? (
                        <span className="absolute inset-0 rounded-full bg-destructive" aria-hidden="true" />
                      ) : null}
                      <span
                        className={cn(
                          "relative text-[12px] tabular-nums",
                          isReview ? "text-destructive-foreground" : "text-foreground",
                          isWeekendSunday && !isReview && "text-destructive",
                          isWeekendSaturday && !isReview && "text-primary"
                        )}
                      >
                        {date.getDate()}
                      </span>
                    </div>

                    <div
                      className={cn(
                        "mt-1 text-[10px] font-semibold tabular-nums",
                        typeof h === "number" ? "text-primary" : "text-muted-foreground"
                      )}
                    >
                      {typeof h === "number" ? `${formatHalfHour(h)}h` : " "}
                    </div>
                  </div>
                );
              },
            }}
          />
        </section>

        {/* Summary card */}
        <section className="bg-card rounded-2xl p-4 border border-border soft-shadow">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{getMonthLabel(selectedMonthDate)} 총 지급액</p>
              <p className="text-2xl font-bold text-primary mt-1">{formatCurrencyKRW(payroll.totalPay)}원</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-primary" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center mt-4">
            <div className="bg-muted/50 rounded-xl p-2">
              <p className="text-xs text-muted-foreground">근무시간</p>
              <p className="text-sm font-semibold text-foreground">{formatHalfHour(payroll.workHours)}h</p>
            </div>
            <div className="bg-muted/50 rounded-xl p-2">
              <p className="text-xs text-muted-foreground">기본급</p>
              <p className="text-sm font-semibold text-foreground">{formatCurrencyKRW(payroll.basePay)}원</p>
            </div>
            <div className="bg-muted/50 rounded-xl p-2">
              <p className="text-xs text-muted-foreground">주휴수당</p>
              <p className="text-sm font-semibold text-foreground">{formatCurrencyKRW(payroll.holidayPay)}원</p>
            </div>
          </div>
        </section>

        {/* Account info */}
        <section className="bg-card rounded-2xl p-4 border border-border soft-shadow">
          <h2 className="text-sm font-bold text-foreground mb-2">계좌 정보</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">은행</p>
              <p className="text-sm font-semibold text-foreground mt-0.5">{employee.bank_name}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">계좌번호</p>
              <p className="text-sm font-semibold text-foreground mt-0.5">{fakeAccountNumber}</p>
            </div>
          </div>
        </section>

        {/* Actions */}
        <section className="pt-1">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="rounded-2xl py-6 font-bold"
              onClick={async () => {
                if (!businessId || !employeeId) return;
                if (confirmToggling) return;
                setConfirmToggling(true);
                try {
                  if (!isConfirmed) {
                    const { error } = await supabase.rpc("confirm_payroll", {
                      _business_id: businessId,
                      _month: monthDate,
                      _worker_id: employeeId,
                    });
                    if (error) throw error;
                    toast({ title: "급여 확정 완료" });
                  } else {
                    const { error } = await supabase
                      .from("payroll_confirmations" as any)
                      .delete()
                      .eq("business_id", businessId)
                      .eq("worker_id", employeeId)
                      .eq("month", monthDate);
                    if (error) throw error;
                    toast({ title: "급여 확정 철회 완료" });
                  }
                  // list + this page summary both
                  await queryClient.invalidateQueries({ queryKey: ["payroll"], exact: false });
                  await queryClient.refetchQueries({ queryKey: ["payroll", "month-summary", businessId, monthDate], exact: true });
                } catch (e) {
                  toast({ variant: "destructive", title: "급여 확정 실패", description: (e as Error).message });
                } finally {
                  setConfirmToggling(false);
                }
              }}
              disabled={confirmToggling}
            >
              {isConfirmed ? "급여 확정 철회" : "급여 확정"}
              <ChevronRight className="w-5 h-5" />
            </Button>

            <Button
              type="button"
              variant="secondary"
              className="rounded-2xl py-6 font-bold"
              onClick={() => setPayslipOpen(true)}
              disabled={!isConfirmed}
            >
              <FileText className="w-5 h-5" />
              급여명세서
            </Button>
          </div>

          <PayslipDialog
            open={payslipOpen}
            onOpenChange={setPayslipOpen}
            data={{
              employeeName: employee.display_name,
              roleLabel: employee.role_label,
              month: selectedMonthDate,
              basePay: payroll.basePay,
              holidayPay: payroll.holidayPay,
              totalPay: payroll.totalPay,
              bankName: employee.bank_name,
              accountNumber: fakeAccountNumber,
            }}
          />
        </section>

        {/* 근무시간 수정 */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="w-[92vw] max-w-md rounded-2xl bg-card border border-border soft-shadow">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">근무시간 수정</DialogTitle>
              <DialogDescription className="sr-only">출근/퇴근 시간을 수정합니다.</DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {editDate ? format(editDate, "yyyy.MM.dd") : ""}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">출근</p>
                  <Input type="time" value={editIn} onChange={(e) => setEditIn(e.target.value)} className="rounded-xl" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">퇴근</p>
                  <Input type="time" value={editOut} onChange={(e) => setEditOut(e.target.value)} className="rounded-xl" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  type="button"
                  className="rounded-xl"
                  disabled={savingEdit || !businessId || !employeeId || !editDate || !editIn || !editOut}
                  onClick={async () => {
                    if (!businessId || !employeeId || !editDate) return;
                    const workDate = format(editDate, "yyyy-MM-dd");
                    setSavingEdit(true);
                    try {
                      const { error } = await supabase
                        .from("attendance_time_logs" as any)
                        .upsert(
                          {
                            business_id: businessId,
                            worker_id: employeeId,
                            work_date: workDate,
                            clock_in_time: `${editIn}:00`,
                            clock_out_time: `${editOut}:00`,
                          },
                          { onConflict: "business_id,worker_id,work_date" }
                        );
                      if (error) throw error;
                      await queryClient.invalidateQueries({ queryKey: ["attendance"], exact: false });
                      await queryClient.invalidateQueries({ queryKey: ["payroll"], exact: false });
                      toast({ title: "근무시간 수정 완료" });
                      setEditOpen(false);
                    } catch (e) {
                      toast({ variant: "destructive", title: "수정 실패", description: (e as Error).message });
                    } finally {
                      setSavingEdit(false);
                    }
                  }}
                >
                  저장
                </Button>
                <Button type="button" variant="secondary" className="rounded-xl" onClick={() => setEditOpen(false)}>
                  취소
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </OwnerLayout>
  );
}
