import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { Info, Fingerprint, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function WorkerDashboard() {
  // UI 전용: 실제 스케줄/상태는 /worker/work(근무) 페이지에서 조회/처리
  const shiftLabel = '18:00 ~ 23:00';
  const statusLabel = '근무 전';
  const helperText = '출근 전 상태입니다.';

  return (
    <WorkerLayout>
      <div className="px-4 pt-4 pb-6 space-y-5">
        {/* SHIFT SCHEDULE card */}
        <section className="bg-card rounded-3xl border border-border soft-shadow-lg p-5 animate-fade-in">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-[0.18em] text-muted-foreground">
                SHIFT SCHEDULE
              </p>
              <h1 className="mt-3 text-2xl font-display font-bold tracking-tight">
                오늘의근무: <span className="text-foreground">{shiftLabel}</span>
              </h1>
            </div>
            <span className="shrink-0 rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-xs font-bold">
              {statusLabel}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-2 text-primary">
            <Info className="w-4 h-4" />
            <p className="text-sm font-medium">{helperText}</p>
          </div>
        </section>

        {/* Big CTA */}
        <section className="py-4">
          <div className="flex items-center justify-center">
            <Link
              to="/worker/work"
              className="group relative grid place-items-center size-56 rounded-full bg-primary text-primary-foreground shadow-primary-glow soft-shadow-lg active:scale-[0.99] transition"
              aria-label="출근하기"
            >
              <div className="absolute inset-0 rounded-full bg-primary/20 blur-2xl -z-10" />
              <div className="grid place-items-center gap-3">
                <Fingerprint className="w-12 h-12 opacity-95" />
                <span className="text-2xl font-display font-bold">출근하기</span>
              </div>
            </Link>
          </div>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            버튼을 눌러 출근을 기록하세요
          </p>
        </section>

        {/* Quick link */}
        <section>
          <Link
            to="/worker/work"
            className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-4 soft-shadow card-hover"
          >
            <div className="min-w-0">
              <p className="text-sm font-bold">근무기록 확인하기</p>
              <p className="text-xs text-muted-foreground mt-1">달력에서 내 근무 기록을 한눈에 확인</p>
            </div>
            <ChevronRight className="w-5 h-5 text-muted-foreground" />
          </Link>
        </section>
      </div>
    </WorkerLayout>
  );
}
