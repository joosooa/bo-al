import { useMemo, useRef, useState } from "react";
import { addMonths, format } from "date-fns";
import { ChevronDown, LogIn, LogOut } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { OwnerAttendanceCalendar, type AttendanceCalendarEvent } from "@/components/attendance/OwnerAttendanceCalendar";
import { WorkerLayout } from "@/components/layout/WorkerLayout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type TodayLogRow = {
  id: string;
  clock_in_time: string | null;
  clock_out_time: string | null;
};

type RecentLogRow = {
  id: string;
  work_date: string;
  clock_in_time: string | null;
  clock_out_time: string | null;
};

function labelForStatus(inTime: string | null | undefined, outTime: string | null | undefined) {
  if (!inTime && !outTime) return "미출근";
  if (inTime && !outTime) return "미퇴근";
  return "근무완료";
}

const weekDays = ["일", "월", "화", "수", "목", "금", "토"];

export function WorkerWorkPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const today = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  // 페이지 진입 시 현재 달
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [dayModalOpen, setDayModalOpen] = useState(false);

  // 스크롤로 월 전환: 과도한 연속 전환 방지
  const lastWheelSwitchAtRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);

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

  const todayLogQuery = useQuery({
    queryKey: ["worker", "attendance", "today", businessId, user?.id, today],
    enabled: !!businessId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        // types may lag; cast to any
        .from("attendance_time_logs" as any)
        .select("id, clock_in_time, clock_out_time")
        .eq("business_id", businessId)
        .eq("worker_id", user!.id)
        .eq("work_date", today)
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      const row = (data as unknown) as TodayLogRow | null;
      return row ?? null;
    },
  });

  const recentLogsQuery = useQuery({
    queryKey: ["worker", "attendance", "recent", businessId, user?.id],
    enabled: !!businessId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_time_logs" as any)
        .select("id, work_date, clock_in_time, clock_out_time")
        .eq("business_id", businessId)
        .eq("worker_id", user!.id)
        .order("work_date", { ascending: false })
        .limit(14);
      if (error) throw error;
      const rows = (data as unknown) as RecentLogRow[] | null;
      return rows ?? [];
    },
  });

  const formatMonth = (date: Date) => `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
  const years = [2023, 2024, 2025, 2026];
  const months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const handleMonthSelect = (year: number, month: number) => {
    setCurrentMonth(new Date(year, month - 1, 1));
    setSelectedDay(null);
    setDayModalOpen(false);
  };

  const switchMonthByDelta = (deltaMonths: number) => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + deltaMonths, 1));
    setSelectedDay(null);
    setDayModalOpen(false);
  };

  const handleCalendarWheel: React.WheelEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    const now = Date.now();
    if (now - lastWheelSwitchAtRef.current < 450) return;

    wheelAccumRef.current += e.deltaY;
    const THRESHOLD = 120;
    if (Math.abs(wheelAccumRef.current) < THRESHOLD) return;

    const direction = wheelAccumRef.current > 0 ? 1 : -1;
    wheelAccumRef.current = 0;
    lastWheelSwitchAtRef.current = now;
    switchMonthByDelta(direction);
  };

  const monthStart = useMemo(
    () => format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1), "yyyy-MM-dd"),
    [currentMonth],
  );
  const monthEnd = useMemo(
    () => format(addMonths(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1), 1), "yyyy-MM-dd"),
    [currentMonth],
  );

  const monthLogsQuery = useQuery({
    queryKey: ["worker", "attendance", "month", businessId, user?.id, monthStart],
    enabled: !!businessId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_time_logs" as any)
        .select("id, work_date, clock_in_time, clock_out_time")
        .eq("business_id", businessId)
        .eq("worker_id", user!.id)
        .gte("work_date", monthStart)
        .lt("work_date", monthEnd)
        .order("work_date", { ascending: true });
      if (error) throw error;
      const rows = (data as unknown) as RecentLogRow[] | null;
      return rows ?? [];
    },
  });

  const monthLogMap = useMemo(() => {
    const map = new Map<number, RecentLogRow>();
    (monthLogsQuery.data ?? []).forEach((r) => {
      const day = Number(String(r.work_date).slice(8, 10));
      map.set(day, r);
    });
    return map;
  }, [monthLogsQuery.data]);

  const calendarEvents = useMemo<AttendanceCalendarEvent[]>(() => {
    const rows = monthLogsQuery.data ?? [];
    return rows.map((r) => {
      const day = Number(String(r.work_date).slice(8, 10));
      const inHHMM = r.clock_in_time ? String(r.clock_in_time).slice(0, 5) : "-";
      const outHHMM = r.clock_out_time ? String(r.clock_out_time).slice(0, 5) : "-";
      const status = labelForStatus(r.clock_in_time, r.clock_out_time);

      const evStatus: AttendanceCalendarEvent["status"] =
        status === "근무완료" ? "normal" : status === "미퇴근" ? "photo" : "correction";

      return {
        id: r.id,
        day,
        workerId: user?.id,
        status: evStatus,
        // 캘린더 라벨 텍스트(짧게): 기록 우선
        staffName: `기록: ${inHHMM}~${outHHMM}`,
        startTime: inHHMM,
        endTime: outHHMM,
      };
    });
  }, [monthLogsQuery.data, user?.id]);

  const status = labelForStatus(todayLogQuery.data?.clock_in_time, todayLogQuery.data?.clock_out_time);
  const inHHMM = todayLogQuery.data?.clock_in_time ? String(todayLogQuery.data?.clock_in_time).slice(0, 5) : null;
  const outHHMM = todayLogQuery.data?.clock_out_time ? String(todayLogQuery.data?.clock_out_time).slice(0, 5) : null;

  const clockInMutation = useMutation({
    mutationFn: async () => {
      if (!businessId || !user?.id) throw new Error("not ready");
      const clockIn = format(new Date(), "HH:mm:ss");

      // If already exists, do nothing
      if (todayLogQuery.data?.clock_in_time) return;

      const { error } = await supabase.from("attendance_time_logs" as any).insert({
        business_id: businessId,
        worker_id: user.id,
        work_date: today,
        clock_in_time: clockIn,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["worker", "attendance"], exact: false });
      toast({ title: "출근 기록 완료", description: "오늘 근무가 시작됐어요." });
    },
    onError: (err: any) => {
      toast({ variant: "destructive", title: "출근 기록 실패", description: err?.message ?? "잠시 후 다시 시도해주세요." });
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: async () => {
      if (!businessId || !user?.id) throw new Error("not ready");
      const clockOut = format(new Date(), "HH:mm:ss");

      // Ensure a row exists
      if (!todayLogQuery.data?.id) {
        const { data: created, error: createErr } = await supabase
          .from("attendance_time_logs" as any)
          .insert({
            business_id: businessId,
            worker_id: user.id,
            work_date: today,
            clock_in_time: format(new Date(), "HH:mm:ss"),
            clock_out_time: clockOut,
          })
          .select("id")
          .maybeSingle();
        if (createErr) throw createErr;
        const createdRow = (created as unknown) as { id?: string } | null;
        if (!createdRow?.id) throw new Error("failed to create log");
        return;
      }

      const { error } = await supabase
        .from("attendance_time_logs" as any)
        .update({ clock_out_time: clockOut })
        .eq("id", todayLogQuery.data.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["worker", "attendance"], exact: false });
      toast({ title: "퇴근 기록 완료", description: "오늘 근무가 종료됐어요." });
    },
    onError: (err: any) => {
      toast({ variant: "destructive", title: "퇴근 기록 실패", description: err?.message ?? "잠시 후 다시 시도해주세요." });
    },
  });

  const datePickerTitle = (
    <Popover>
      <PopoverTrigger asChild>
        <button className="flex items-center gap-1 font-bold text-lg hover:text-primary transition-colors">
          {formatMonth(currentMonth)}
          <ChevronDown className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 bg-card border border-border z-50" align="center">
        <div className="space-y-3">
          <div className="flex justify-center gap-2">
            {years.map((y) => (
              <button
                key={y}
                onClick={() => handleMonthSelect(y, currentMonth.getMonth() + 1)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                  currentMonth.getFullYear() === y
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80",
                )}
              >
                {y}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {months.map((m) => (
              <button
                key={m}
                onClick={() => handleMonthSelect(currentMonth.getFullYear(), m)}
                className={cn(
                  "px-2 py-2 rounded-lg text-sm font-medium transition-colors",
                  currentMonth.getMonth() + 1 === m
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80",
                )}
              >
                {m}월
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );

  const selectedDate = useMemo(() => {
    if (!selectedDay) return null;
    return format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), selectedDay), "yyyy-MM-dd");
  }, [currentMonth, selectedDay]);

  const selectedLog = useMemo(() => {
    if (!selectedDay) return null;
    return monthLogMap.get(selectedDay) ?? null;
  }, [monthLogMap, selectedDay]);

  const isSelectedToday = selectedDate === today;
  const selectedIn = (isSelectedToday ? todayLogQuery.data?.clock_in_time : selectedLog?.clock_in_time) ?? null;
  const selectedOut = (isSelectedToday ? todayLogQuery.data?.clock_out_time : selectedLog?.clock_out_time) ?? null;
  const selectedStatus = labelForStatus(selectedIn, selectedOut);
  const selectedInHHMM = selectedIn ? String(selectedIn).slice(0, 5) : "-";
  const selectedOutHHMM = selectedOut ? String(selectedOut).slice(0, 5) : "-";

  return (
    <WorkerLayout
      customTitle={datePickerTitle}
      showBusinessSelector={false}
      showChatButton
      preventScroll
      headerBottom={
        <div className="grid grid-cols-7">
          {weekDays.map((d, idx) => (
            <div
              key={d}
              className={cn(
                "text-center text-xs font-medium py-1",
                idx === 0 ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {d}
            </div>
          ))}
        </div>
      }
    >
      <div className="h-full bg-background-light">
        <div className="h-full p-0">
          <div className="h-full rounded-none bg-card soft-shadow overflow-hidden" onWheel={handleCalendarWheel}>
            <OwnerAttendanceCalendar
              month={currentMonth}
              events={calendarEvents}
              selectedDay={selectedDay ?? undefined}
              showWeekHeader={false}
              onSelectDay={(day) => {
                setSelectedDay(day);
                setDayModalOpen(true);
              }}
              onSelectEvent={(ev) => {
                setSelectedDay(ev.day);
                setDayModalOpen(true);
              }}
            />
          </div>
        </div>

        <Dialog open={dayModalOpen} onOpenChange={setDayModalOpen}>
          <DialogContent className="w-[92vw] max-w-md rounded-2xl bg-card border border-border soft-shadow p-0 overflow-hidden">
            <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
              <DialogTitle className="text-base font-bold">
                {selectedDate ? `${selectedDate} 근무 기록` : "근무 기록"}
              </DialogTitle>
              <DialogDescription className="sr-only">선택한 날짜의 출퇴근 기록을 확인합니다.</DialogDescription>
            </DialogHeader>

            <div className="px-5 pb-5 pt-4 space-y-4">
              {!businessIdQuery.isLoading && !businessId ? (
                <div className="p-4 rounded-xl bg-muted/40 border border-border text-sm text-muted-foreground">
                  근무지를 찾지 못했어요. 먼저 사장님에게 초대 코드를 받아 근무지에 참여해 주세요.
                </div>
              ) : null}

              {monthLogsQuery.isLoading ? (
                <div className="p-4 rounded-xl bg-muted/40 border border-border text-sm text-muted-foreground">
                  불러오는 중…
                </div>
              ) : null}

              {!monthLogsQuery.isLoading && selectedDate && !isSelectedToday && !selectedLog ? (
                <div className="p-4 rounded-xl bg-muted/40 border border-border text-sm text-muted-foreground">
                  해당 날짜에 기록이 없어요.
                </div>
              ) : null}

              {selectedDate ? (
                <div className="rounded-xl bg-background/50 border border-border p-4">
                  <p className="text-sm font-bold">상태: {selectedStatus}</p>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    기록: {selectedInHHMM} ~ {selectedOutHHMM}
                  </p>
                </div>
              ) : null}

              {/* 오늘 날짜일 때만 출/퇴근 버튼 노출 (기존 기능 유지) */}
              {isSelectedToday ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    className="rounded-xl"
                    disabled={!businessId || clockInMutation.isPending || Boolean(todayLogQuery.data?.clock_in_time)}
                    onClick={() => clockInMutation.mutate()}
                  >
                    <LogIn className="w-4 h-4 mr-2" />
                    {todayLogQuery.data?.clock_in_time ? "출근완료" : clockInMutation.isPending ? "처리중…" : "출근"}
                  </Button>
                  <Button
                    variant="outline"
                    className="rounded-xl"
                    disabled={!businessId || clockOutMutation.isPending || Boolean(todayLogQuery.data?.clock_out_time)}
                    onClick={() => clockOutMutation.mutate()}
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    {todayLogQuery.data?.clock_out_time ? "퇴근완료" : clockOutMutation.isPending ? "처리중…" : "퇴근"}
                  </Button>
                </div>
              ) : null}

              {/* 참고용: 최근 기록(기존 기능 유지하되, 달력 UI 아래에만 간단히) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-muted-foreground">최근 14건</h3>
                </div>
                {recentLogsQuery.isLoading ? (
                  <div className="p-3 rounded-xl bg-muted/40 border border-border text-sm text-muted-foreground">
                    불러오는 중…
                  </div>
                ) : null}
                {!recentLogsQuery.isLoading && (recentLogsQuery.data ?? []).length === 0 ? (
                  <div className="p-3 rounded-xl bg-muted/40 border border-border text-sm text-muted-foreground">
                    아직 기록이 없어요.
                  </div>
                ) : null}
                {(recentLogsQuery.data ?? []).slice(0, 6).map((r) => {
                  const inT = r.clock_in_time ? String(r.clock_in_time).slice(0, 5) : "-";
                  const outT = r.clock_out_time ? String(r.clock_out_time).slice(0, 5) : "-";
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-background/50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold tabular-nums">{r.work_date}</p>
                        <p className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                          기록: {inT} ~ {outT}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </WorkerLayout>
  );
}
