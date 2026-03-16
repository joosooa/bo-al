import { useEffect, useMemo, useRef, useState } from 'react';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { OwnerAttendanceCalendar, type AttendanceCalendarEvent } from '@/components/attendance/OwnerAttendanceCalendar';
import { AttendanceRequestFab } from '@/components/attendance/AttendanceRequestFab';
import { Badge } from '@/components/ui/badge';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addMonths, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

const weekDays = ["일", "월", "화", "수", "목", "금", "토"];

export function OwnerAttendancePage() {
  const [selectedStaff, setSelectedStaff] = useState('all');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  // 페이지 진입(마운트) 시 항상 '현재 달'로 시작
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [workListOpen, setWorkListOpen] = useState(false);

  const { businessId } = useOwnerBusiness();
  const queryClient = useQueryClient();

  useEffect(() => {
    const now = new Date();
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDay(null);
    setWorkListOpen(false);
  }, []);

  // 데모 데이터(출퇴근 기록)가 없으면 한 번 자동 생성
  useEffect(() => {
    if (!businessId) return;
    const key = `boal_demo_time_logs_seeded:${businessId}`;
    // 과거에 실패했는데도 key가 찍혀 재시도가 막히는 케이스가 있어,
    // '실제로 로그가 존재할 때만' key를 유지한다.
    // (count=0이면 항상 재시드 시도)

    (async () => {
      try {
        const { count, error } = await supabase
          .from('attendance_time_logs' as any)
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId);
        if (error) {
          // 에러면 다음 진입에서 재시도할 수 있도록 key를 남기지 않는다.
          localStorage.removeItem(key);
          return;
        }

        if ((count ?? 0) === 0) {
          await supabase.functions.invoke('seed-demo-payroll');
          await queryClient.invalidateQueries({ queryKey: ['attendance'] });
          await queryClient.invalidateQueries({ queryKey: ['payroll'] });
          await queryClient.invalidateQueries({ queryKey: ['owner-business'] });

          // 시드 후 실제로 로그가 생겼는지 확인 후에만 key를 찍는다.
          const { count: afterCount } = await supabase
            .from('attendance_time_logs' as any)
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId);
          if ((afterCount ?? 0) > 0) localStorage.setItem(key, '1');
          else localStorage.removeItem(key);
          return;
        }

        // 이미 로그가 있으면 key가 없을 때만 찍어서 불필요한 재검사를 줄임
        if (!localStorage.getItem(key)) localStorage.setItem(key, '1');
      } finally {
        // finally에서 무조건 key 찍지 않음(실패 재시드 막힘 방지)
      }
    })();
  }, [businessId, queryClient]);

  // 스크롤로 월 전환: 과도한 연속 전환 방지
  const lastWheelSwitchAtRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);
  const toggleFilter = (filterId: string) => {
    setActiveFilters(prev => prev.includes(filterId) ? prev.filter(f => f !== filterId) : [...prev, filterId]);
  };
  const formatMonth = (date: Date) => {
    return `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
  };

  const monthStart = useMemo(() => format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1), 'yyyy-MM-dd'), [currentMonth]);
  const monthEnd = useMemo(() => format(addMonths(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1), 1), 'yyyy-MM-dd'), [currentMonth]);

  const { data: rawMonthEvents = [] } = useQuery({
    queryKey: ['attendance', 'month-events', businessId, monthStart],
    enabled: !!businessId,
    queryFn: async () => {
      // 1) shift 목록
      const { data: shifts, error: shiftError } = await supabase
        .from('attendance_shifts')
        .select('id, work_date, start_time, end_time, worker_id, request_origin, request_id')
        .eq('business_id', businessId)
        .gte('work_date', monthStart)
        .lt('work_date', monthEnd);
      if (shiftError) throw shiftError;

      const workerIds = Array.from(new Set((shifts ?? []).map(s => s.worker_id)));
      // 2) 프로필(이름) 매핑
      let nameMap = new Map<string, string>();
      if (workerIds.length) {
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('user_id, display_name')
          .in('user_id', workerIds);
        if (profileError) throw profileError;
        (profiles ?? []).forEach(p => {
          if (p.user_id) nameMap.set(p.user_id, p.display_name ?? '알바생');
        });
      }

      const events: AttendanceCalendarEvent[] = (shifts ?? []).map(s => {
        const day = Number(String(s.work_date).slice(8, 10));
        return {
          id: s.id,
          day,
          staffName: nameMap.get(s.worker_id) ?? '알바생',
          workerId: s.worker_id,
          status: 'normal',
          startTime: String(s.start_time).slice(0, 5),
          endTime: String(s.end_time).slice(0, 5),
          requestOrigin: (s as any).request_origin ?? null,
          requestId: (s as any).request_id ?? null,
        };
      });

      return events;
    },
  });

  const calendarEvents = useMemo(() => {
    const byStaff = selectedStaff === 'all'
      ? rawMonthEvents
      : rawMonthEvents.filter(e => e.staffName === selectedStaff);
    const byStatus = activeFilters.length === 0 ? byStaff : byStaff.filter(e => activeFilters.includes(e.status));
    return byStatus;
  }, [activeFilters, rawMonthEvents, selectedStaff]);

  // 월 선택 옵션 생성
  const years = [2023, 2024, 2025, 2026];
  const months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const handleMonthSelect = (year: number, month: number) => {
    setCurrentMonth(new Date(year, month - 1, 1));
    setSelectedDay(null);
    setWorkListOpen(false);
  };

  const switchMonthByDelta = (deltaMonths: number) => {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + deltaMonths, 1));
    setSelectedDay(null);
    setWorkListOpen(false);
  };

  const handleCalendarWheel: React.WheelEventHandler<HTMLDivElement> = e => {
    // 페이지 스크롤/바운스 방지 (캘린더에서만 월 전환)
    e.preventDefault();

    const now = Date.now();
    if (now - lastWheelSwitchAtRef.current < 450) return;

    wheelAccumRef.current += e.deltaY;
    // 트랙패드/휠 모두 대응하도록 누적값 기반 임계치
    const THRESHOLD = 120;
    if (Math.abs(wheelAccumRef.current) < THRESHOLD) return;

    const direction = wheelAccumRef.current > 0 ? 1 : -1;
    wheelAccumRef.current = 0;
    lastWheelSwitchAtRef.current = now;
    switchMonthByDelta(direction);
  };
  const datePickerTitle = <Popover>
      <PopoverTrigger asChild>
        <button className="flex items-center gap-1 font-bold text-lg hover:text-primary transition-colors">
          {formatMonth(currentMonth)}
          <ChevronDown className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 bg-card border border-border z-50" align="center">
        <div className="space-y-3">
          {/* 연도 선택 */}
          <div className="flex justify-center gap-2">
            {years.map(year => <button key={year} onClick={() => handleMonthSelect(year, currentMonth.getMonth() + 1)} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium transition-colors", currentMonth.getFullYear() === year ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80")}>
                {year}
              </button>)}
          </div>
          {/* 월 선택 */}
          <div className="grid grid-cols-4 gap-2">
            {months.map(month => <button key={month} onClick={() => handleMonthSelect(currentMonth.getFullYear(), month)} className={cn("px-2 py-2 rounded-lg text-sm font-medium transition-colors", currentMonth.getMonth() + 1 === month ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80")}>
                {month}월
              </button>)}
          </div>
        </div>
      </PopoverContent>
    </Popover>;

  // 근무시간 계산 (휴게시간 반영)
  const calcWorkHours = (start: string, end: string) => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const totalMinutes = (eh * 60 + em) - (sh * 60 + sm);
    const totalHours = totalMinutes / 60;
    let breakMinutes = 0;
    if (totalHours >= 8) breakMinutes = 60;
    else if (totalHours >= 4) breakMinutes = 30;
    const netHours = (totalMinutes - breakMinutes) / 60;
    return { totalHours, breakMinutes, netHours };
  };

  const formatScheduleWithBreak = (start: string, end: string) => {
    const { breakMinutes } = calcWorkHours(start, end);
    const breakLabel = breakMinutes > 0 ? ` (휴게${breakMinutes}분)` : '';
    return `스케줄 : ${start} ~ ${end}${breakLabel}`;
  };

  const toMinutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };

  const isLate = (scheduledStart: string, clockIn?: string | null) => {
    if (!clockIn) return false;
    const inHHMM = String(clockIn).slice(0, 5);
    // 지각 기준: 시작시간 + 1분 초과
    return toMinutes(inHHMM) > toMinutes(scheduledStart) + 1;
  };

  const selectedDayEvents = useMemo(() => {
    if (!selectedDay) return [];
    return calendarEvents.filter(e => e.day === selectedDay);
  }, [calendarEvents, selectedDay]);

  const selectedDate = useMemo(() => {
    if (!selectedDay) return null;
    return format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), selectedDay), 'yyyy-MM-dd');
  }, [currentMonth, selectedDay]);

  const workerIdsForSelectedDay = useMemo(() => {
    return Array.from(new Set(selectedDayEvents.map(e => e.workerId).filter(Boolean))) as string[];
  }, [selectedDayEvents]);


  const { data: dayLogs = new Map<string, { clock_in_time: string | null; clock_out_time: string | null }>() } = useQuery({
    queryKey: ['attendance', 'day-time-logs', businessId, selectedDate, workerIdsForSelectedDay.join(',')],
    enabled: !!businessId && !!selectedDate && workerIdsForSelectedDay.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        // types가 즉시 반영되지 않을 수 있어 any 캐스팅
        .from('attendance_time_logs' as any)
        .select('worker_id, clock_in_time, clock_out_time')
        .eq('business_id', businessId)
        .eq('work_date', selectedDate)
        .in('worker_id', workerIdsForSelectedDay);
      if (error) throw error;

      const map = new Map<string, { clock_in_time: string | null; clock_out_time: string | null }>();
      (data ?? []).forEach((row: any) => {
        map.set(row.worker_id, {
          clock_in_time: row.clock_in_time ?? null,
          clock_out_time: row.clock_out_time ?? null,
        });
      });
      return map;
    },
  });


  return <OwnerLayout
      customTitle={datePickerTitle}
      showBusinessSelector={false}
      preventScroll
      headerBottom={
        <div className="grid grid-cols-7">
          {weekDays.map((day, idx) => (
            <div
              key={day}
              className={cn(
                "text-center text-xs font-medium py-1",
                idx === 0 ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {day}
            </div>
          ))}
        </div>
      }
    >
      <div className="h-full bg-background-light">
        {/* 한 화면에 들어오도록: 내부 스크롤 없이 카드 영역에서 캘린더가 꽉 차게 */}
        <div className="h-full p-0">
          <div
            className="h-full rounded-none bg-card soft-shadow overflow-hidden"
            onWheel={handleCalendarWheel}
          >
            <OwnerAttendanceCalendar
              month={currentMonth}
              events={calendarEvents}
              selectedDay={selectedDay ?? undefined}
              showWeekHeader={false}
              onSelectDay={day => {
                setSelectedDay(day);
                setWorkListOpen(true);
              }}
              onSelectEvent={ev => {
                setSelectedDay(ev.day);
                setWorkListOpen(true);
              }}
            />
          </div>
        </div>

        {/* 선택 날짜 근무자 리스트: 모달 */}
        <Dialog open={workListOpen} onOpenChange={setWorkListOpen}>
          <DialogContent className="w-[92vw] max-w-md rounded-2xl bg-card border border-border soft-shadow p-0 overflow-hidden">
            <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
              <DialogTitle className="text-base font-bold">
                {selectedDay ? `${formatMonth(currentMonth)} ${selectedDay}일 근무자` : '오늘 근무자'}
              </DialogTitle>
              <DialogDescription className="sr-only">
                선택한 날짜의 근무자 목록과 출퇴근 기록을 확인합니다.
              </DialogDescription>
              <p className="text-xs text-muted-foreground">
                {selectedDayEvents.length}명
              </p>
            </DialogHeader>

            <div className="px-5 pb-5 pt-3">
              <div className="rounded-xl bg-background/50 border border-border overflow-hidden">
                {selectedDayEvents.length === 0 ? <div className="p-4 text-sm text-muted-foreground">선택한 날짜에 등록된 근무가 없습니다.</div> : selectedDayEvents.map(ev => <div key={ev.id} className="p-4 border-b border-border last:border-b-0">
                       <div className="flex items-start justify-between gap-3">
                         <div className="flex items-start gap-2">
                           <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center mt-0.5">
                            <span className="text-xs font-bold">{ev.staffName.charAt(0)}</span>
                          </div>
                           <div>
                             <p className="font-bold text-sm">{ev.staffName}</p>
                             <p className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap tabular-nums">
                                {formatScheduleWithBreak(ev.startTime, ev.endTime)}
                             </p>
                            {(() => {
                              const log = ev.workerId ? dayLogs.get(ev.workerId) : undefined;
                              const hasIn = Boolean(log?.clock_in_time);
                              const hasOut = Boolean(log?.clock_out_time);

                              const tags: Array<'근무완료' | '미출근' | '미퇴근' | '지각'> = [];
                              if (!hasIn && !hasOut) tags.push('미출근');
                              if (hasIn && !hasOut) tags.push('미퇴근');
                              if (hasIn && hasOut) tags.push('근무완료');
                              if (hasIn && isLate(ev.startTime, log?.clock_in_time)) tags.push('지각');

                              const inHHMM = log?.clock_in_time ? String(log.clock_in_time).slice(0, 5) : null;
                              const outHHMM = log?.clock_out_time ? String(log.clock_out_time).slice(0, 5) : null;

                               return (
                                 <div className="mt-2 space-y-2">
                                   <p className="text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                                     기록: {inHHMM ?? '-'} ~ {outHHMM ?? '-'}
                                     {inHHMM && outHHMM ? (() => {
                                       const inMin = toMinutes(inHHMM);
                                       const outMin = toMinutes(outHHMM);
                                       const actualMin = outMin - inMin;
                                       const actualH = actualMin / 60;
                                       let actualBreak = 0;
                                       if (actualH >= 8) actualBreak = 60;
                                       else if (actualH >= 4) actualBreak = 30;
                                       const actualNetH = (actualMin - actualBreak) / 60;
                                       return <> ({actualNetH.toFixed(1)}h)</>;
                                     })() : null}
                                   </p>

                                   <div className="flex flex-nowrap gap-1.5 overflow-x-auto">
                                     {tags.map(t => {
                                       const variant = t === '미출근' ? 'destructive' : t === '지각' ? 'default' : 'secondary';
                                       return (
                                         <Badge key={t} variant={variant as any} className="h-5 px-2 text-[11px] shrink-0 whitespace-nowrap">
                                           {t}
                                         </Badge>
                                       );
                                     })}
                                   </div>
                                 </div>
                               );
                            })()}
                          </div>
                        </div>
                      </div>
                    </div>)}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* 오른쪽 하단 알람(요청) 버튼 */}
        <AttendanceRequestFab />

      </div>
    </OwnerLayout>;
}