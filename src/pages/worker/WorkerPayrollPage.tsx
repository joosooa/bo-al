import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle, Circle, Clock, FileText } from "lucide-react";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";

import { WorkerLayout } from "@/components/layout/WorkerLayout";
import { Button } from "@/components/ui/button";
import { PayslipDialog } from "@/components/payroll/PayslipDialog";
import { formatCurrencyKRW, getMonthLabel } from "@/features/payroll/mockPayroll";
import { formatHalfHour } from "@/features/payroll/formatHours";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

type MonthSummaryRow = {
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
};

export function WorkerPayrollPage() {
  const { user } = useAuth();
  const now = useMemo(() => new Date(), []);
  const monthLabel = getMonthLabel(now);
  const monthDate = useMemo(() => format(new Date(now.getFullYear(), now.getMonth(), 1), "yyyy-MM-dd"), [now]);

  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 10_000);
    return () => window.clearInterval(t);
  }, []);

  const businessIdQuery = useQuery({
    queryKey: ["worker", "business-id", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_members")
        .select("business_id")
        .eq("worker_id", user!.id)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data?.business_id as string | null) ?? null;
    },
  });

  const businessId = businessIdQuery.data ?? null;

  const { dataUpdatedAt, data: myRow, isLoading, error } = useQuery({
    queryKey: ["payroll", "worker", "month-summary", businessId, user?.id, monthDate],
    enabled: !!businessId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_payroll_month_summary", {
        _business_id: businessId,
        _month: monthDate,
      });
      if (error) throw error;
      const rows = (data ?? []) as MonthSummaryRow[];
      return rows.find((r) => r.worker_id === user!.id) ?? null;
    },
  });

  const updatedLabel = useMemo(() => {
    if (!dataUpdatedAt) return "업데이트 대기중";
    const diffMs = Math.max(0, nowTick - dataUpdatedAt);
    const mins = Math.floor(diffMs / 60000);
    if (mins <= 0) return "방금 업데이트됨";
    return `${mins}분 전 업데이트됨`;
  }, [dataUpdatedAt, nowTick]);

  const [payslipOpen, setPayslipOpen] = useState(false);
  const statusLabel = myRow?.status === "confirmed" ? "확정됨" : myRow?.review_required ? "검토필요" : "정산전";

  return (
    <WorkerLayout title="급여 정산" showBusinessSelector>
      <div className="px-4 py-4 space-y-4">
        {/* 이번달 카드 */}
        <section className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl p-5 border-primary border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{updatedLabel}</span>
            </div>

            <div
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold border",
                myRow?.status === "confirmed"
                  ? "bg-success/10 text-success border-success/15"
                  : myRow?.review_required
                    ? "bg-destructive/10 text-destructive border-destructive/15"
                    : "bg-primary/10 text-primary border-primary/15",
              )}
            >
              {myRow?.status === "confirmed" ? (
                <>
                  <CheckCircle className="w-3 h-3" />
                  확정됨
                </>
              ) : myRow?.review_required ? (
                <>
                  <AlertTriangle className="w-3 h-3" />
                  검토필요
                </>
              ) : (
                <>
                  <Circle className="w-3 h-3" />
                  정산전
                </>
              )}
            </div>
          </div>

          <p className="text-sm text-muted-foreground mt-3">{monthLabel} 예상 정산액</p>

          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-3xl font-bold text-foreground">
              {formatCurrencyKRW(myRow?.total_pay ?? 0)}
            </span>
            <span className="text-lg text-muted-foreground">원</span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="bg-card/60 rounded-xl p-2 border border-border">
              <p className="text-[11px] text-muted-foreground">근무시간</p>
              <p className="text-sm font-semibold text-foreground">{formatHalfHour(myRow?.work_hours ?? 0)}h</p>
            </div>
            <div className="bg-card/60 rounded-xl p-2 border border-border">
              <p className="text-[11px] text-muted-foreground">기본급</p>
              <p className="text-sm font-semibold text-foreground">{formatCurrencyKRW(myRow?.base_pay ?? 0)}원</p>
            </div>
            <div className="bg-card/60 rounded-xl p-2 border border-border">
              <p className="text-[11px] text-muted-foreground">주휴수당</p>
              <p className="text-sm font-semibold text-foreground">{formatCurrencyKRW(myRow?.holiday_pay ?? 0)}원</p>
            </div>
          </div>

          {myRow?.review_required ? (
            <div className="mt-3 text-[11px] text-destructive">
              출퇴근 기록이 불완전한 날이 {myRow.incomplete_log_days}일 있어요. 사장님에게 정정을 요청해 주세요.
            </div>
          ) : null}
        </section>

        {/* 상세 */}
        <section className="bg-card rounded-2xl p-4 border border-border soft-shadow">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">내 정산 정보</h2>
            <span className="text-[11px] text-muted-foreground">상태: {statusLabel}</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-muted-foreground">성명</p>
              <p className="text-sm font-semibold text-foreground mt-1">{myRow?.display_name ?? "-"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">직급</p>
              <p className="text-sm font-semibold text-foreground mt-1">{myRow?.role_label ?? "-"}</p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-muted-foreground">입금 계좌</p>
              <p className="text-sm font-semibold text-foreground mt-1 truncate">
                {myRow?.bank_name ? `${myRow.bank_name} · ${myRow.account_number_masked}` : "-"}
              </p>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <Button
              className="rounded-xl flex-1"
              disabled={!myRow || myRow.status !== "confirmed"}
              onClick={() => setPayslipOpen(true)}
            >
              <FileText className="w-4 h-4 mr-2" />
              급여 명세서 보기
            </Button>
            <Button
              variant="outline"
              className="rounded-xl"
              disabled
              title="사장님 확정 후 이용 가능"
            >
              지급일
            </Button>
          </div>

          {myRow && myRow.status !== "confirmed" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              * 사장님이 {monthLabel} 급여를 확정하면 급여명세서를 확인할 수 있어요.
            </p>
          ) : null}

          {!businessIdQuery.isLoading && !businessId ? (
            <p className="mt-3 text-xs text-muted-foreground">
              근무지를 찾지 못했어요. 먼저 사장님에게 초대 코드를 받아 근무지에 참여해 주세요.
            </p>
          ) : null}

          {isLoading ? <p className="mt-3 text-xs text-muted-foreground">급여 데이터를 불러오는 중…</p> : null}
          {error ? <p className="mt-3 text-xs text-destructive">급여 데이터를 불러오지 못했어요.</p> : null}
          {!isLoading && !error && businessId && !myRow ? (
            <p className="mt-3 text-xs text-muted-foreground">이번 달 정산 데이터가 아직 없어요.</p>
          ) : null}
        </section>
      </div>

      {myRow ? (
        <PayslipDialog
          open={payslipOpen}
          onOpenChange={setPayslipOpen}
          data={{
            employeeName: myRow.display_name,
            roleLabel: myRow.role_label,
            month: new Date(now.getFullYear(), now.getMonth(), 1),
            basePay: myRow.base_pay,
            holidayPay: myRow.holiday_pay,
            totalPay: myRow.total_pay,
            bankName: myRow.bank_name,
            accountNumber: myRow.account_number_masked,
          }}
        />
      ) : null}
    </WorkerLayout>
  );
}
