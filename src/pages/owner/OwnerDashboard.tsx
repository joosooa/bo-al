import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { CalendarCheck, ChevronRight, Cloud, CloudRain, CloudSnow, FileText, Megaphone, Sun, User, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useWeather } from '@/hooks/useWeather';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { useMemo, useState } from 'react';
import { TodayAttendanceModal } from '@/components/attendance/TodayAttendanceModal';
import { OwnerNoticeBoardModal } from '@/components/notices/OwnerNoticeBoardModal';
import { OwnerEmployeeListModal } from '@/components/staff/OwnerEmployeeListModal';
export function OwnerDashboard() {
  const weather = useWeather();
  const { businessId } = useOwnerBusiness();
  const [todayModalOpen, setTodayModalOpen] = useState(false);
  const [noticeBoardOpen, setNoticeBoardOpen] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const today = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);

  const demoStaffNames = useMemo(() => new Set(['최영철', '박영자', '이옥순', '정준하']), []);

  const { data: staffCount = 0 } = useQuery({
    queryKey: ['staff', 'count', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      // Demo: ensure missing details exist (best-effort)
      try {
        await supabase.functions.invoke('ensure-demo-staff');
      } catch {
        // ignore
      }

      const { data: members, error: memErr } = await supabase
        .from('business_members')
        .select('worker_id')
        .eq('business_id', businessId);
      if (memErr) throw memErr;

      const workerIds = Array.from(new Set((members ?? []).map((m: any) => m.worker_id))) as string[];
      if (workerIds.length === 0) return 0;

      const { data: profiles, error: profErr } = await supabase
        .from('profiles')
        .select('user_id, display_name')
        .in('user_id', workerIds);
      if (profErr) throw profErr;

      return (profiles ?? []).filter((p: any) => demoStaffNames.has(String(p.display_name ?? ''))).length;
    },
  });

  const { data: latestNotices = [] } = useQuery({
    queryKey: ['notices', 'latest', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('business_notices' as any)
        .select('id,title,created_at')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false })
        .limit(2);
      if (error) throw error;
      return (data ?? []) as unknown as Array<{ id: string; title: string; created_at: string }>;
    },
  });

  const { data: todaySummary } = useQuery({
    queryKey: ['attendance', 'today-summary', businessId, today],
    enabled: !!businessId,
    queryFn: async () => {
      const { data: shifts, error: shiftErr } = await supabase
        .from('attendance_shifts')
        .select('worker_id, start_time')
        .eq('business_id', businessId)
        .eq('work_date', today);
      if (shiftErr) throw shiftErr;

      const workerIds = Array.from(new Set((shifts ?? []).map((s) => s.worker_id)));
      const { data: logs, error: logErr } = await supabase
        .from('attendance_time_logs' as any)
        .select('worker_id, clock_in_time, clock_out_time')
        .eq('business_id', businessId)
        .eq('work_date', today)
        .in('worker_id', workerIds.length ? workerIds : ['00000000-0000-0000-0000-000000000000']);
      if (logErr) throw logErr;

      const logMap = new Map<string, { in: string | null; out: string | null }>();
      (logs ?? []).forEach((l: any) => logMap.set(l.worker_id, { in: l.clock_in_time ?? null, out: l.clock_out_time ?? null }));

      const nowMin = (() => {
        const d = new Date();
        return d.getHours() * 60 + d.getMinutes();
      })();

      let completed = 0;
      let scheduled = 0;
      let absent = 0;

      (shifts ?? []).forEach((s: any) => {
        const log = logMap.get(s.worker_id);
        const hasIn = Boolean(log?.in);
        const hasOut = Boolean(log?.out);
        if (hasIn && hasOut) {
          completed += 1;
          return;
        }
        if (hasIn && !hasOut) {
          // 진행중(미퇴근)은 출근완료로 집계
          completed += 1;
          return;
        }
        const startHHMM = String(s.start_time).slice(0, 5);
        const [h, m] = startHHMM.split(':').map(Number);
        const startMin = h * 60 + m;
        if (nowMin < startMin) scheduled += 1;
        else absent += 1;
      });

      return { completed, scheduled, absent };
    },
  });
  const WeatherIcon = (() => {
    if (weather.status !== 'success') return Cloud;
    switch (weather.kind) {
      case 'clear':
        return Sun;
      case 'rain':
        return CloudRain;
      case 'snow':
        return CloudSnow;
      case 'thunder':
        return Zap;
      default:
        return Cloud;
    }
  })();
  return <OwnerLayout preventScroll>
      <div className="px-3 pt-1.5 pb-1.5 flex flex-col h-full gap-[5px]">
        {/* 상단 인사 + 오늘 날씨 */}
        <section className="animate-fade-in">
          <div className="flex items-start justify-between gap-2.5 mx-1.5 my-1.5">
            <div className="min-w-0">
              <p className="text-[14px] text-muted-foreground py-0 font-bold pb-0 pt-[2px] ml-[5px]">사장님,</p>
              <p className="text-[14px] font-bold leading-snug text-foreground ml-[5px] my-0 mt-0">
                오늘도 보울과 함께 시작해봐요!
              </p>
            </div>

            <div className="shrink-0 flex flex-col items-end gap-1">
              <div className="inline-flex items-center gap-1.5">
                <WeatherIcon className="w-4.5 h-4.5 text-primary" />
                {weather.status === 'loading' && <span className="text-[11px] font-semibold text-foreground">날씨 불러오는 중</span>}
                {weather.status === 'error' && <span className="text-[11px] font-semibold text-foreground">날씨 확인</span>}
                {weather.status === 'success' && <span className="text-[11px] font-semibold text-foreground">
                    {weather.label} {Math.round(weather.temperatureC)}°
                  </span>}
              </div>
              
            </div>
          </div>
        </section>

        {/* 오늘 출근 현황 카드 */}
        <section className="animate-fade-in">
          <div className="rounded-xl bg-card p-3 soft-shadow border border-border px-[12px] py-[11px] pt-[12px] pb-[4px] pl-[15px]">
            <div className="flex items-center justify-between mb-2.5">
              <div className="bg-primary/10 p-2 rounded-xl">
                <CalendarCheck className="w-5 h-5 text-primary" />
              </div>
              <button
                type="button"
                onClick={() => setTodayModalOpen(true)}
                className="flex items-center text-muted-foreground hover:text-foreground transition-colors"
                aria-label="오늘 근무자 상세 보기"
              >
                <ChevronRight className="w-4.5 h-4.5" />
              </button>
            </div>
            <p className="font-bold text-xs mb-[6px]">오늘 출근 현황</p>
            <div className="flex items-center justify-between my-0 mb-0 px-[4px] border-none rounded-none gap-[5px]">
              <div className="flex-1 flex flex-col items-center px-2 bg-emerald-100 dark:bg-emerald-900/30 my-[4px] rounded-[1rem] py-[7px]">
                <span className="text-[9px] text-emerald-900 dark:text-emerald-100 font-semibold mb-1.5">출근 완료</span>
                <span className="text-emerald-900 dark:text-emerald-100 font-bold text-[14px]">{todaySummary?.completed ?? 0}</span>
              </div>
              <div className="flex-1 flex flex-col items-center px-2 rounded-[1rem] bg-sky-100 dark:bg-sky-900/30 my-[4px] py-[7px]">
                <span className="text-[9px] text-sky-900 dark:text-sky-100 font-semibold mb-1.5">출근 예정</span>
                <span className="text-sky-900 dark:text-sky-100 font-bold text-[14px]">{todaySummary?.scheduled ?? 0}</span>
              </div>
              <div className="flex-1 flex flex-col items-center px-2 rounded-[1rem] bg-rose-100 dark:bg-rose-900/30 my-[4px] py-[7px]">
                <span className="text-[9px] text-rose-900 dark:text-rose-100 font-semibold mb-1.5">미출근</span>
                <span className="text-rose-900 dark:text-rose-100 font-bold text-[14px]">{todaySummary?.absent ?? 0}</span>
              </div>
            </div>
          </div>
        </section>

        <TodayAttendanceModal businessId={businessId} open={todayModalOpen} onOpenChange={setTodayModalOpen} />
        <OwnerNoticeBoardModal businessId={businessId} open={noticeBoardOpen} onOpenChange={setNoticeBoardOpen} />
        <OwnerEmployeeListModal businessId={businessId} open={staffModalOpen} onOpenChange={setStaffModalOpen} />

        {/* 가게 공지사항 카드 */}
        <section className="animate-fade-in" style={{
        animationDelay: '0.05s'
      }}>
          <div className="rounded-xl bg-card p-3 soft-shadow border border-border py-[12px] px-[12px] pl-[15px]">
            <div className="flex items-center justify-between mb-2.5">
              <div className="bg-primary/10 p-2 rounded-xl">
                <Megaphone className="w-5 h-5 text-primary" />
              </div>
              <button
                type="button"
                onClick={() => setNoticeBoardOpen(true)}
                className="flex items-center text-muted-foreground hover:text-foreground transition-colors"
                aria-label="가게 공지사항 게시판 열기"
              >
                <ChevronRight className="w-4.5 h-4.5" />
              </button>
            </div>
            <p className="text-xs font-bold mb-2">가게 공지사항</p>
            <div className="divide-y divide-border border-y border-border">
              {latestNotices.length === 0 ? (
                <div className="py-3 text-xs text-muted-foreground">아직 공지사항이 없어요.</div>
              ) : (
                latestNotices.map((n, idx) => (
                  <div
                    key={n.id}
                    className="flex items-center justify-between text-sm py-1.5"
                  >
                    <span className="text-foreground truncate flex-1 mr-2 text-xs">
                      {n.title}
                    </span>
                    <span className="text-muted-foreground text-xs shrink-0">
                      {format(new Date(n.created_at), 'MM.dd')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 직원 & 계약서 요청 카드 (2열) */}
        <section className="animate-slide-up grid grid-cols-2 gap-2" style={{
        animationDelay: '0.1s'
      }}>
          {/* 직원 */}
          <button
            type="button"
            onClick={() => setStaffModalOpen(true)}
            className="rounded-xl bg-card p-3 soft-shadow border border-border py-[14px] px-[12px] pl-[15px] text-left"
            aria-label="직원 목록 보기"
          >
            <div className="mb-2.5 -mt-1 flex items-center justify-between">
              <div className="bg-primary/10 p-2 rounded-xl">
                <User className="w-5 h-5 text-primary" />
              </div>
              <ChevronRight className="w-4.5 h-4.5 text-muted-foreground" />
            </div>
            <p className="text-xs font-bold mt-0 my-px p-0">직원</p>
            <p className="text-[11px] text-muted-foreground mt-1">재직 {staffCount}명</p>
          </button>

          {/* 계약서 요청 */}
          <Link to="/owner/contracts" className="rounded-xl bg-card p-3 soft-shadow border border-border py-[14px] px-[12px] pl-[15px]">
            <div className="flex items-center justify-between mb-2.5 -mt-1">
              <div className="bg-primary/10 p-2 rounded-xl">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <ChevronRight className="w-4.5 h-4.5 text-muted-foreground" />
            </div>
            <p className="text-xs font-bold">계약서 보관함</p>
            <p className="text-[11px] text-muted-foreground mt-1">서명 대기중</p>
          </Link>
        </section>
      </div>
    </OwnerLayout>;
}