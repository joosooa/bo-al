import { useEffect, useMemo, useState } from 'react';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { ArrowRight, ChevronRight, Clock, CheckCircle, Circle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { formatCurrencyKRW, getMonthLabel } from '@/features/payroll/mockPayroll';
import { formatHalfHour } from '@/features/payroll/formatHours';
import { supabase } from '@/integrations/supabase/client';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
type FilterType = 'all' | 'pending' | 'confirmed';
export function OwnerPayrollPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const now = useMemo(() => new Date(), []);
  const selectedMonth = getMonthLabel(now);
  const [filter, setFilter] = useState<FilterType>('all');
  const {
    businessId,
    isLoading: businessLoading
  } = useOwnerBusiness();

  // NOTE: toISOString()는 타임존에 따라 날짜가 하루 밀릴 수 있어 local format 사용
  const monthDate = useMemo(() => format(new Date(now.getFullYear(), now.getMonth(), 1), 'yyyy-MM-dd'), [now]);
  const {
    data: employeesRaw = [],
    isLoading: payrollLoading,
    error,
    dataUpdatedAt
  } = useQuery({
    queryKey: ['payroll', 'month-summary', businessId, monthDate],
    enabled: !!businessId,
    queryFn: async () => {
      const {
        data,
        error
      } = await supabase.rpc('get_payroll_month_summary', {
        _business_id: businessId,
        _month: monthDate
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
        status: 'confirmed' | 'pending';
        review_required: boolean;
        incomplete_log_days: number;
      }>;
    }
  });

  // 혹시 남아있는 '알바생' 더미 레코드는 화면에서 숨김(데이터 정리 버튼으로 제거 권장)
  const employees = useMemo(() => employeesRaw.filter(e => (e.display_name ?? '').trim() !== '알바생'), [employeesRaw]);
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 10_000);
    return () => window.clearInterval(t);
  }, []);
  const updatedLabel = useMemo(() => {
    if (!dataUpdatedAt) return '업데이트 대기중';
    const diffMs = Math.max(0, nowTick - dataUpdatedAt);
    const mins = Math.floor(diffMs / 60000);
    if (mins <= 0) return '방금 업데이트됨';
    return `${mins}분 전 업데이트됨`;
  }, [dataUpdatedAt, nowTick]);
  const filteredEmployees = employees.filter(emp => {
    if (filter === 'all') return true;
    if (filter === 'pending') return emp.status === 'pending';
    if (filter === 'confirmed') return emp.status === 'confirmed';
    return true;
  });
  const totalEstimated = employees.reduce((sum, emp) => sum + (emp.total_pay ?? 0), 0);
  const totalEmployees = employees.length;
  const handleSeedDemo = async () => {
    await supabase.functions.invoke('seed-demo-payroll');
    await queryClient.invalidateQueries({
      queryKey: ['owner-business']
    });
    await queryClient.invalidateQueries({
      queryKey: ['payroll']
    });
    await queryClient.invalidateQueries({
      queryKey: ['attendance']
    });
  };
  const handleCleanupDemo = async () => {
    const ok = window.confirm("현재 사업장에서 데모 직원 4명(박영자/최영철/정준하/이옥순)만 남기고 나머지 직원 데이터를 모두 삭제할까요?");
    if (!ok) return;
    await supabase.functions.invoke('cleanup-demo-workers');
    await queryClient.invalidateQueries({
      queryKey: ['payroll']
    });
    await queryClient.invalidateQueries({
      queryKey: ['attendance']
    });
  };
  return <OwnerLayout title="월별 급여 정산" showBusinessSelector={false}>
      {/* Custom Header with Back Button */}
      

      <div className="px-4 py-4 space-y-4">
        {/* Estimated Settlement Card */}
        <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl p-5 border-primary border">
          <div className="flex items-center gap-2 mb-1">
            
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{updatedLabel}</span>
            </div>
          </div>
          
          <p className="text-sm text-muted-foreground mt-3">
            {selectedMonth} 실시간 예상 정산액
          </p>
          
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-3xl font-bold text-foreground">
              {formatCurrencyKRW(totalEstimated)}
            </span>
            <span className="text-lg text-muted-foreground">원</span>
          </div>
          
          

          <div className="flex items-center justify-between mt-4">
            <button onClick={() => navigate('/owner/payroll/report')} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              <ArrowRight className="w-3.5 h-3.5" />
              월별 상세 리포트 보기
            </button>

            <div className="flex items-center gap-3">
              
              
            </div>
          </div>
          
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2">
          <button onClick={() => setFilter('all')} className={cn('px-4 py-2 rounded-full text-sm font-medium transition-all', filter === 'all' ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-muted/80')}>
            전체
          </button>
          <button onClick={() => setFilter('pending')} className={cn('flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all', filter === 'pending' ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-muted/80')}>
            <Circle className="w-3 h-3" />
            정산전
          </button>
          <button onClick={() => setFilter('confirmed')} className={cn('flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all', filter === 'confirmed' ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-muted/80')}>
            <CheckCircle className="w-3 h-3" />
            확정됨
          </button>
        </div>

        {/* Employee List Header */}
        <h2 className="text-base font-bold text-foreground pt-2">직원별 정산 현황</h2>

        {/* Employee Cards */}
        <div className="space-y-3">
          {(businessLoading || payrollLoading) && <div className="text-sm text-muted-foreground">급여 데이터를 불러오는 중…</div>}

          {error ? <div className="text-sm text-destructive">급여 데이터를 불러오지 못했어요.</div> : null}

          {filteredEmployees.map(employee => <div key={employee.worker_id} className="bg-card rounded-2xl p-4 border border-border soft-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-foreground">{employee.display_name}</h3>
                    <span
                      className={cn(
                        'flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border',
                        employee.status === 'confirmed'
                          ? 'bg-success/10 text-success border-success/15'
                          : employee.review_required
                            ? 'bg-destructive/10 text-destructive border-destructive/15'
                            : 'bg-primary/10 text-primary border-primary/15'
                      )}
                    >
                      {employee.status === 'confirmed' ? (
                        <>
                          <CheckCircle className="w-3 h-3" />
                          확정됨
                        </>
                      ) : employee.review_required ? (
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
                    </span>
                  </div>
                  
                </div>

                <button onClick={() => navigate(`/owner/payroll/${employee.worker_id}`)} className="p-1 rounded-full hover:bg-muted transition-colors" aria-label={`${employee.display_name} 급여 정산 상세 보기`}>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center mb-3">
                <div className="bg-muted/50 rounded-xl p-2">
                  <p className="text-xs text-muted-foreground">근무시간</p>
                  <p className="text-sm font-semibold text-foreground">{formatHalfHour(employee.work_hours)}h</p>
                </div>
                <div className="bg-muted/50 rounded-xl p-2">
                  <p className="text-xs text-muted-foreground">기본급</p>
                  <p className="text-sm font-semibold text-foreground">{formatCurrencyKRW(employee.base_pay)}원</p>
                </div>
                <div className="bg-muted/50 rounded-xl p-2">
                  <p className="text-xs text-muted-foreground">주휴수당</p>
                  <p className="text-sm font-semibold text-foreground">{formatCurrencyKRW(employee.holiday_pay)}원</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border">
                <span className="text-sm text-muted-foreground">
                  {employee.status === 'confirmed' ? '최종 정산액' : '예상 정산액'}
                </span>
                <span className="text-lg font-bold text-primary">
                  {formatCurrencyKRW(employee.total_pay)}원
                </span>
              </div>
            </div>)}
        </div>
      </div>
    </OwnerLayout>;
}