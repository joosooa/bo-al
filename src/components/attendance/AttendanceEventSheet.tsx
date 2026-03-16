import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { AttendanceCalendarEvent } from "@/components/attendance/OwnerAttendanceCalendar";
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  monthLabel: string;
  day?: number | null;
  event?: AttendanceCalendarEvent | null;
};
function statusLabel(status: AttendanceCalendarEvent["status"]) {
  switch (status) {
    case "normal":
      return "정상";
    case "gps":
      return "GPS";
    case "photo":
      return "사진수동";
    case "correction":
      return "정정요청";
  }
}
export function AttendanceEventSheet({
  open,
  onOpenChange,
  monthLabel,
  day,
  event
}: Props) {
  const initial = event?.staffName?.charAt(0) ?? "";
  const showStatusBadge = Boolean(event?.status) && event?.status !== "correction";
  return <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className={cn("p-0", "rounded-t-2xl", "border border-border", "bg-card")}>
        <SheetHeader className="px-5 pt-5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center soft-shadow">
                <span className="font-bold text-sm text-foreground">{initial}</span>
              </div>
              <div>
                <SheetTitle className="text-lg font-bold">
                  {event?.staffName ?? "일정"}
                </SheetTitle>
                <div className="mt-1 flex items-center gap-2">
                  {showStatusBadge ? <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-medium">
                      {statusLabel(event.status)}
                    </span> : null}
                  {day ? <span className="text-xs text-muted-foreground">{monthLabel} {day}일</span> : null}
                </div>
              </div>
            </div>

            <SheetClose className={cn("rounded-full p-2", "hover:bg-muted transition-colors", "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background")} aria-label="닫기">
              <X className="w-5 h-5 text-muted-foreground" />
            </SheetClose>
          </div>
        </SheetHeader>

        <div className="px-5 pb-6">
          <div className="rounded-xl bg-background/50 border border-border soft-shadow overflow-hidden">
            <div className="p-4">
              <p className="text-sm font-bold">근무 정보</p>
              <p className="text-sm text-muted-foreground mt-1">
                오늘 근무: {event ? <span className="font-medium text-foreground">
                    {event.startTime} ~ {event.endTime}
                  </span> : "-"}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <SheetClose className={cn("w-full py-3 rounded-full", "text-sm font-bold", "bg-muted text-foreground", "hover:bg-muted/80 transition-colors")}>
              닫기
            </SheetClose>
          </div>
        </div>
      </SheetContent>
    </Sheet>;
}