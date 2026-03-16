import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ShiftRow = {
  id: string;
  work_date: string;
  start_time: string;
  end_time: string;
  worker_id: string;
};

type LogRow = {
  worker_id: string;
  clock_in_time: string | null;
  clock_out_time: string | null;
};

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function isLate(scheduledStartHHMM: string, clockIn?: string | null) {
  if (!clockIn) return false;
  const inHHMM = String(clockIn).slice(0, 5);
  return toMinutes(inHHMM) > toMinutes(scheduledStartHHMM) + 1;
}

export function TodayAttendanceModal({
  businessId,
  open,
  onOpenChange,
}: {
  businessId: string | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const today = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  const { data, isLoading, error } = useQuery({
    queryKey: ["attendance", "today-modal", businessId, today],
    enabled: !!businessId && open,
    queryFn: async () => {
      const { data: shifts, error: shiftErr } = await supabase
        .from("attendance_shifts")
        .select("id, work_date, start_time, end_time, worker_id")
        .eq("business_id", businessId)
        .eq("work_date", today);
      if (shiftErr) throw shiftErr;

      const workerIds = Array.from(new Set((shifts ?? []).map((s) => s.worker_id)));

      const { data: logs, error: logErr } = await supabase
        .from("attendance_time_logs" as any)
        .select("worker_id, clock_in_time, clock_out_time")
        .eq("business_id", businessId)
        .eq("work_date", today)
        .in("worker_id", workerIds.length ? workerIds : ["00000000-0000-0000-0000-000000000000"]);
      if (logErr) throw logErr;

      const { data: profiles, error: profileErr } = await supabase
        .from("profiles")
        .select("user_id, display_name")
        .in("user_id", workerIds.length ? workerIds : ["00000000-0000-0000-0000-000000000000"]);
      if (profileErr) throw profileErr;

      const nameMap = new Map<string, string>();
      (profiles ?? []).forEach((p) => nameMap.set(p.user_id, p.display_name ?? "알바생"));

      const logMap = new Map<string, LogRow>();
      (logs ?? []).forEach((l: any) => logMap.set(l.worker_id, l));

      const items = (shifts ?? ([] as ShiftRow[])).map((s: any) => {
        const log = logMap.get(s.worker_id);
        const inHHMM = log?.clock_in_time ? String(log.clock_in_time).slice(0, 5) : null;
        const outHHMM = log?.clock_out_time ? String(log.clock_out_time).slice(0, 5) : null;
        const tags: Array<"근무완료" | "미출근" | "미퇴근" | "지각"> = [];
        if (!inHHMM && !outHHMM) tags.push("미출근");
        if (inHHMM && !outHHMM) tags.push("미퇴근");
        if (inHHMM && outHHMM) tags.push("근무완료");
        if (inHHMM && isLate(String(s.start_time).slice(0, 5), log?.clock_in_time)) tags.push("지각");

        return {
          id: s.id,
          workerId: s.worker_id,
          name: nameMap.get(s.worker_id) ?? "알바생",
          startHHMM: String(s.start_time).slice(0, 5),
          endHHMM: String(s.end_time).slice(0, 5),
          inHHMM,
          outHHMM,
          tags,
        };
      });

      return { items };
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[100vw] h-[100dvh] max-w-none rounded-none bg-card border-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
          <DialogTitle className="text-base font-bold">오늘 근무자</DialogTitle>
          <DialogDescription className="sr-only">오늘 근무자 목록과 출퇴근 기록을 확인합니다.</DialogDescription>
          <p className="text-xs text-muted-foreground">{today} · {(data?.items?.length ?? 0)}명</p>
        </DialogHeader>

        <div className="px-5 py-4 overflow-auto h-[calc(100dvh-76px)]">
          {isLoading ? <p className="text-sm text-muted-foreground">불러오는 중…</p> : null}
          {error ? <p className="text-sm text-destructive">데이터를 불러오지 못했어요.</p> : null}

          {!isLoading && !error && (data?.items?.length ?? 0) === 0 ? (
            <div className="p-4 text-sm text-muted-foreground rounded-xl bg-muted/40">오늘 등록된 근무가 없습니다.</div>
          ) : null}

          <div className="space-y-3">
            {(data?.items ?? []).map((it) => (
              <div key={it.id} className="bg-card rounded-2xl p-4 border border-border soft-shadow">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">{it.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 tabular-nums whitespace-nowrap">
                      {it.startHHMM} ~ {it.endHHMM}
                    </p>

                    <div className="mt-2 flex flex-nowrap gap-1.5 overflow-x-auto">
                      {it.tags.map((t) => {
                        const variant = t === "미출근" ? "destructive" : t === "지각" ? "default" : "secondary";
                        return (
                          <Badge key={t} variant={variant as any} className={cn("h-5 px-2 text-[11px] shrink-0 whitespace-nowrap")}>
                            {t}
                          </Badge>
                        );
                      })}
                    </div>

                    <p className="text-xs text-muted-foreground mt-2 whitespace-nowrap tabular-nums">
                      기록: {it.inHHMM ?? "-"} ~ {it.outHHMM ?? "-"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
