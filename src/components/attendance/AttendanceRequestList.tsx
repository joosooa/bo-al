import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type AttendanceRequestStatus = "pending" | "approved" | "rejected";
export type AttendanceRequestType = "add" | "delete" | "change";

export type AttendanceChangeRequest = {
  id: string;
  business_id: string;
  worker_id: string;
  to_worker_id?: string | null;
  work_date: string;
  type: AttendanceRequestType;
  from_start: string | null;
  from_end: string | null;
  to_start: string | null;
  to_end: string | null;
  status: AttendanceRequestStatus;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
};

function timeRange(start?: string | null, end?: string | null) {
  if (!start || !end) return "-";
  return `${start.slice(0, 5)} ~ ${end.slice(0, 5)}`;
}

function calcBreakMinutes(start?: string | null, end?: string | null) {
  if (!start || !end) return null;
  const [sh, sm] = start.slice(0, 5).split(":").map(Number);
  const [eh, em] = end.slice(0, 5).split(":").map(Number);
  const totalMinutes = eh * 60 + em - (sh * 60 + sm);
  const totalHours = totalMinutes / 60;
  if (totalHours >= 8) return 60;
  if (totalHours >= 4) return 30;
  return 0;
}

function netHoursLabel(start?: string | null, end?: string | null) {
  if (!start || !end) return "-";
  const [sh, sm] = start.slice(0, 5).split(":").map(Number);
  const [eh, em] = end.slice(0, 5).split(":").map(Number);
  const totalMinutes = eh * 60 + em - (sh * 60 + sm);
  const breakMinutes = calcBreakMinutes(start, end) ?? 0;
  const net = (totalMinutes - breakMinutes) / 60;
  return `${net.toFixed(1)}h`;
}

function requestTagLabel(t: AttendanceRequestType) {
  if (t === "add") return "추가";
  if (t === "delete") return "삭제";
  return "변경";
}

function requestTagClass(t: AttendanceRequestType) {
  if (t === "add") return "bg-success/15 text-success";
  if (t === "delete") return "bg-destructive/15 text-destructive";
  return "bg-primary/15 text-primary";
}

export function AttendanceRequestList({
  items,
  kind,
  workerNameById,
  decidingId,
  onApprove,
  onReject,
  onSetStatus,
}: {
  items: AttendanceChangeRequest[];
  kind: "pending" | "done";
  workerNameById: Record<string, string>;
  decidingId: string | null;
  onApprove?: (requestId: string) => void;
  onReject?: (requestId: string) => void;
  onSetStatus?: (requestId: string, next: "approved" | "rejected") => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nextStatusById, setNextStatusById] = useState<
    Record<string, "approved" | "rejected">
  >({});

  const isBusy = useMemo(() => Boolean(decidingId), [decidingId]);

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {kind === "pending" ? "대기 중인 요청이 없어요." : "완료된 요청이 없어요."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((r) => {
        const workerName = workerNameById[r.worker_id] ?? "알바생";

        const start = r.type === "add" ? r.to_start : r.from_start;
        const end = r.type === "add" ? r.to_end : r.from_end;
        const breakMinutes = calcBreakMinutes(start, end);
        const toWorkerId = r.to_worker_id ?? null;
        const toWorkerName = toWorkerId ? workerNameById[toWorkerId] ?? "알바생" : null;
        const hasValidToWorker = r.type !== "change" || (!!toWorkerId && toWorkerId !== r.worker_id);

        const effectiveNext = nextStatusById[r.id] ?? (r.status === "approved" ? "rejected" : "approved");

        return (
          <div
            key={r.id}
            className="rounded-2xl border border-border bg-card soft-shadow px-5 py-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-2">
                {/* 상단: 태그 + 이름(변경이면 A -> B) */}
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "inline-flex items-center shrink-0",
                      "px-2 py-0.5 rounded-full text-xs font-bold",
                      requestTagClass(r.type)
                    )}
                  >
                    {requestTagLabel(r.type)}
                  </span>

                  <div className="min-w-0 flex items-center gap-1 text-sm font-bold">
                    {r.type === "change" ? (
                      <>
                        <span className="truncate">{workerName}</span>
                        <span className="shrink-0 text-muted-foreground">→</span>
                        <span className={cn("truncate", !toWorkerName && "text-muted-foreground")}>
                          {toWorkerName ?? "알바생"}
                        </span>
                      </>
                    ) : (
                      <span className="truncate">{workerName}</span>
                    )}
                  </div>
                </div>

                {/* 변경(to_worker_id)은 알바생이 요청 생성 시 이미 지정됨 */}

                {/* 하단 정보 */}
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">{r.work_date}</p>
                  <p className="text-xs text-muted-foreground">
                    근무 시간 : {timeRange(start, end)}
                    {breakMinutes && breakMinutes > 0 ? (
                      <> (휴게 {breakMinutes}분)</>
                    ) : null}
                  </p>
                </div>
              </div>
            </div>

            {kind === "pending" ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  className="w-full"
                  disabled={decidingId === r.id || !hasValidToWorker}
                  onClick={() => onApprove?.(r.id)}
                >
                  확정
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "w-full",
                    // outline 기본 hover(accent)이 파랗게 보이는 경우가 있어, 철회는 회색 계열로 고정
                    "hover:bg-muted hover:text-foreground hover:border-border"
                  )}
                  disabled={decidingId === r.id}
                  onClick={() => onReject?.(r.id)}
                >
                  철회
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={isBusy}
                    onClick={() => setEditingId(r.id)}
                  >
                    상태변경
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    disabled
                  >
                    {r.status === "approved" ? "확정완료" : "철회완료"}
                  </Button>
                </div>

                {/* 상태변경: 카드 아래 인라인 대신 '창' 형태로 표시 */}
                <Dialog open={editingId === r.id} onOpenChange={(open) => setEditingId(open ? r.id : null)}>
                  <DialogContent className="w-[92vw] max-w-sm rounded-2xl bg-card border border-border soft-shadow">
                    <DialogHeader>
                      <DialogTitle className="text-base font-bold">상태 변경</DialogTitle>
                      <DialogDescription className="text-xs">
                        어떤 상태로 바꿀지 선택한 다음, 적용을 눌러주세요.
                      </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3">
                      <ToggleGroup
                        type="single"
                        value={effectiveNext}
                        onValueChange={(v) => {
                          if (v !== "approved" && v !== "rejected") return;
                          setNextStatusById((prev) => ({ ...prev, [r.id]: v }));
                        }}
                        className="w-full justify-start gap-1 rounded-xl bg-muted/40 p-1"
                      >
                        <ToggleGroupItem
                          value="approved"
                          aria-label="확정으로 변경"
                          className={cn(
                            "flex-1 h-10 rounded-lg text-xs font-bold",
                            "hover:bg-muted",
                            "data-[state=on]:bg-primary/15 data-[state=on]:text-primary"
                          )}
                        >
                          확정
                        </ToggleGroupItem>
                        <ToggleGroupItem
                          value="rejected"
                          aria-label="철회로 변경"
                          className={cn(
                            "flex-1 h-10 rounded-lg text-xs font-bold",
                            "hover:bg-muted",
                            "data-[state=on]:bg-muted data-[state=on]:text-foreground"
                          )}
                        >
                          철회
                        </ToggleGroupItem>
                      </ToggleGroup>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          className="w-full rounded-xl"
                          disabled={decidingId === r.id || !onSetStatus}
                          onClick={() => {
                            onSetStatus?.(r.id, effectiveNext);
                            setEditingId(null);
                          }}
                        >
                          적용
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className={cn(
                            "w-full rounded-xl",
                            // 취소 hover도 회색 계열로 고정
                            "hover:bg-muted hover:text-foreground hover:border-border"
                          )}
                          disabled={isBusy}
                          onClick={() => setEditingId(null)}
                        >
                          취소
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
