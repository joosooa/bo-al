import * as React from "react";
import { ArrowRightLeft, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
export type AttendanceEventStatus = "normal" | "gps" | "photo" | "correction";
export type AttendanceRequestOrigin = "add" | "delete" | "change";
export type AttendanceCalendarEvent = {
  id: string;
  day: number; // day-of-month in the provided month
  staffName: string;
  workerId?: string; // 직원별 색상 적용을 위해 추가
  status: AttendanceEventStatus;
  startTime: string;
  endTime: string;
  requestOrigin?: AttendanceRequestOrigin | null;
  requestId?: string | null;
};
type Props = {
  month: Date;
  events: AttendanceCalendarEvent[];
  selectedDay?: number;
  onSelectDay?: (day: number) => void;
  onSelectEvent?: (event: AttendanceCalendarEvent) => void;
  showWeekHeader?: boolean;
};
const weekDays = ["일", "월", "화", "수", "목", "금", "토"];
function getDaysInMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}
function getFirstDayOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
}
function groupEventsByDay(events: AttendanceCalendarEvent[]) {
  return events.reduce<Record<number, AttendanceCalendarEvent[]>>((acc, ev) => {
    acc[ev.day] ??= [];
    acc[ev.day].push(ev);
    return acc;
  }, {});
}
// 4명 기본 파스텔 팔레트 (Bo-al primary와 조화)
// NOTE: 컴포넌트에 직접 HSL 값을 박지 않고, 디자인 토큰(--pastel-*) 기반 컬러를 사용
const PASTEL_PALETTE = [
  'bg-pastel-pink/55 text-foreground',
  'bg-pastel-mint/55 text-foreground',
  'bg-pastel-yellow/55 text-foreground',
  'bg-pastel-purple/55 text-foreground',
];

// 특정 worker ID 맵핑 (데모 데이터용)
const WORKER_COLOR_MAP: Record<string, number> = {
  'f2e3f0f7-25b6-4448-9c7d-0dd3e524e9fa': 0, // 정준하 - 파스텔 핑크
  'aaed82f6-7263-4813-84d1-c3fe138088e8': 1, // 이옥순 - 파스텔 민트
  '2a238955-7bdd-42fb-8286-8bf368d8703c': 2, // 박영자 - 파스텔 옐로우
  '28d0d736-eaaa-43c8-8293-635fbe96835d': 3, // 최영철 - 파스텔 퍼플
};

function getWorkerColor(workerId?: string, index?: number) {
  if (!workerId) return 'bg-muted/60 text-muted-foreground';
  
  // 맵핑된 ID가 있으면 사용
  if (workerId in WORKER_COLOR_MAP) {
    return PASTEL_PALETTE[WORKER_COLOR_MAP[workerId]];
  }
  
  // 없으면 해시 기반 할당
  const hash = workerId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return PASTEL_PALETTE[hash % PASTEL_PALETTE.length];
}

function statusPillClass(status: AttendanceEventStatus, workerId?: string, index?: number) {
  switch (status) {
    case "normal":
      return getWorkerColor(workerId, index);
    case "gps":
      return "bg-primary/15 text-primary";
    case "photo":
      return "bg-warning/15 text-warning";
    case "correction":
      return "bg-destructive/15 text-destructive";
  }
}
export function OwnerAttendanceCalendar({
  month,
  events,
  selectedDay,
  onSelectDay,
  onSelectEvent,
  showWeekHeader = true
}: Props) {
  const daysInMonth = React.useMemo(() => getDaysInMonth(month), [month]);
  const days = React.useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );
  const eventsByDay = React.useMemo(() => groupEventsByDay(events), [events]);
  const firstDayOfThisMonth = React.useMemo(() => getFirstDayOfMonth(month), [month]);
  const weeksCount = React.useMemo(
    () => Math.ceil((firstDayOfThisMonth + daysInMonth) / 7),
    [daysInMonth, firstDayOfThisMonth]
  );

  // 6주(행) 달력일 때 셀 높이가 낮아 라벨이 잘려 보이기 쉬움 → 더 촘촘한 라벨 스타일
  const denseLabels = weeksCount >= 6;

  type CalendarCell =
    | { kind: "prev"; day: number }
    | { kind: "current"; day: number }
    | { kind: "next"; day: number };

  const leadingCells = React.useMemo<CalendarCell[]>(() => {
    const prevMonth = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    const prevMonthDays = getDaysInMonth(prevMonth);
    const count = firstDayOfThisMonth;

    // e.g. count=2 => prevMonthDays-1, prevMonthDays
    return Array.from({ length: count }, (_, i) => ({
      kind: "prev",
      day: prevMonthDays - count + 1 + i
    }));
  }, [firstDayOfThisMonth, month]);

  const currentCells = React.useMemo<CalendarCell[]>(
    () => days.map(d => ({ kind: "current", day: d })),
    [days]
  );

  const trailingCells = React.useMemo<CalendarCell[]>(() => {
    const totalCells = firstDayOfThisMonth + daysInMonth;
    const remainder = totalCells % 7;
    const count = remainder === 0 ? 0 : 7 - remainder;
    return Array.from({ length: count }, (_, i) => ({ kind: "next", day: i + 1 }));
  }, [daysInMonth, firstDayOfThisMonth]);
  const gridCells = React.useMemo<CalendarCell[]>(
    () => [...leadingCells, ...currentCells, ...trailingCells],
    [leadingCells, currentCells, trailingCells]
  );

  // today highlight: 실제 '오늘' 날짜 기반으로 표시 (현재 보고 있는 month 기준)
  const todayInThisMonth = React.useMemo(() => {
    const today = new Date();
    const sameYear = today.getFullYear() === month.getFullYear();
    const sameMonth = today.getMonth() === month.getMonth();
    return sameYear && sameMonth ? today.getDate() : null;
  }, [month]);

  const isToday = (day: number) => todayInThisMonth === day;
  return <section className={cn("w-full h-full", "bg-transparent", "animate-slide-up")} style={{
    animationDelay: "0.1s"
  }} aria-label="근태 캘린더">
      {/* 요일 헤더 */}
      {showWeekHeader ? (
        <div className="grid grid-cols-7 mb-3 px-2 pt-2">
          {weekDays.map((day, idx) => (
            <div
              key={idx}
              className={cn(
                "text-center text-xs font-medium py-1.5",
                idx === 0 ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {day}
            </div>
          ))}
        </div>
      ) : null}

      {/* 날짜 그리드: 해당 월만 표시 + 주(행) 개수에 맞춰 높이 자동 분배 */}
      <div
        className="grid grid-cols-7 gap-0 px-2 pb-2 h-full"
        style={{ gridTemplateRows: `repeat(${weeksCount}, minmax(0, 1fr))` }}
      >
        {gridCells.map((cell, idx) => {
          const rowIndex = Math.floor(idx / 7);
          const isLastRow = rowIndex === weeksCount - 1;
          const rowBorderClass = isLastRow ? "border-b-0" : "border-b border-border";

          const day = cell.day;
          const isCurrentMonth = cell.kind === "current";
          const dayEvents = isCurrentMonth ? eventsByDay[day] ?? [] : [];
          const isSelected = isCurrentMonth && selectedDay === day;
          const dayOfWeek = isCurrentMonth
            ? (firstDayOfThisMonth + (day - 1)) % 7
            : idx % 7;

          return (
            <div
              key={`${cell.kind}-${day}-${idx}`}
              className={cn(
                "px-1 py-1",
                rowBorderClass,
                "flex flex-col min-h-0",
                // 선택해도 그리드 선 모양(라운드/테두리)이 바뀌지 않도록 배경만 아주 약하게
                isSelected && "bg-muted/20"
              )}
            >
              <button
                type="button"
                onClick={() => (isCurrentMonth ? onSelectDay?.(day) : undefined)}
                disabled={!isCurrentMonth}
                className={cn(
                  "w-full flex items-center justify-center shrink-0",
                  !isCurrentMonth && "cursor-default",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                )}
                aria-label={`${day}일 선택`}
              >
                <div
                  className={cn(
                    // 선택/오늘 상태에서 숫자가 원형 배지로 보이도록
                    "inline-flex items-center justify-center rounded-full text-sm",
                    // 원 크기: 더 작게
                    "w-5 h-5",
                    // 오늘 날짜: primary 배경, 선택: 더 연한 하늘색
                    isCurrentMonth && isToday(day) && !isSelected && "bg-primary text-white font-bold",
                    // selected: primary를 더 옅게(투명 파스텔 느낌)
                    isCurrentMonth && isSelected && !isToday(day) && "bg-primary/25 text-white font-bold",
                    isCurrentMonth && isToday(day) && isSelected && "bg-primary text-white font-bold"
                  )}
                >
                  <span
                    className={cn(
                      dayOfWeek === 0 && "text-destructive",
                      dayOfWeek === 6 && "text-primary",
                      isCurrentMonth ? "" : "text-muted-foreground/40",
                      (isCurrentMonth && (isToday(day) || isSelected)) && "text-white"
                    )}
                  >
                    {day}
                  </span>
                </div>
              </button>

              {/* 네이버 캘린더 느낌: 점 대신 일정 라벨 */}
              <div className={cn(
                "mt-1 flex flex-col flex-1 min-h-0 overflow-hidden",
                denseLabels ? "gap-0.5" : "gap-1"
              )}>
                {dayEvents.slice(0, 2).map((ev, idx) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectEvent?.(ev)}
                    className={cn(
                      "w-full text-left",
                      denseLabels ? "px-1 py-0 rounded-[0.2rem]" : "px-1.5 py-0.5 rounded-[0.2rem]",
                      // 폰트 1단계 축소
                      denseLabels ? "text-[8px] leading-tight font-medium" : "text-[9px] leading-none font-medium",
                      "truncate",
                      statusPillClass(ev.status, ev.workerId, idx),
                      "hover:opacity-90 transition-opacity"
                    )}
                    title={`${ev.staffName} ${ev.startTime}-${ev.endTime}`}
                  >
                    <span
                      className={cn(
                        "inline-flex items-center min-w-0",
                        // 아이콘을 텍스트에 더 붙게
                        // 아이콘을 글자에 최대한 붙임
                        "gap-0"
                      )}
                    >
                      {ev.requestOrigin === "add" ? (
                        <Plus
                          aria-hidden
                          className={cn(
                            "shrink-0",
                            // 너무 작아서 안 보이는 느낌이 나지 않도록, 8~10px 범위로 고정
                             denseLabels ? "w-[7px] h-[7px] mr-[1px]" : "w-[8px] h-[8px] mr-[1px]"
                          )}
                        />
                      ) : ev.requestOrigin === "change" ? (
                        <ArrowRightLeft
                          aria-hidden
                          className={cn(
                            "shrink-0",
                             denseLabels ? "w-[7px] h-[7px] mr-[1px]" : "w-[8px] h-[8px] mr-[1px]"
                          )}
                        />
                      ) : null}
                      <span className="truncate">{ev.staffName}</span>
                    </span>
                  </button>
                ))}
                {dayEvents.length > 2 && (
                  <div
                    className={cn(
                      "w-full text-left",
                      denseLabels ? "px-1 py-0 rounded-[0.2rem]" : "px-1.5 py-0.5 rounded-[0.2rem]",
                      denseLabels ? "text-[9px] leading-tight font-medium" : "text-[10px] leading-none font-medium",
                      "truncate",
                      "bg-muted/60 text-muted-foreground"
                    )}
                    title={`+${dayEvents.length - 2}`}
                  >
                    +{dayEvents.length - 2}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>;
}