import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { 
  ChevronRight, 
  Store, 
  MapPin, 
  Users, 
  Wallet,
  CreditCard, 
  Sparkles, 
  Receipt, 
  FolderOpen, 
  Download,
  Bell,
  HelpCircle,
  MessageCircle,
  FileText,
  LogOut,
  UserX,
  CheckCircle,
  Link as LinkIcon
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onClick?: () => void;
  showArrow?: boolean;
  showDownload?: boolean;
}

function MenuItem({ icon, label, value, onClick, showArrow = true, showDownload = false }: MenuItemProps) {
  return (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between py-3.5 px-1 hover:bg-muted/50 rounded-xl transition-colors"
    >
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-[15px] text-foreground">{label}</span>
      </div>
      <div className="flex items-center gap-2">
        {value && <span className="text-sm text-muted-foreground">{value}</span>}
        {showArrow && <ChevronRight className="w-5 h-5 text-muted-foreground" />}
        {showDownload && <Download className="w-5 h-5 text-primary" />}
      </div>
    </button>
  );
}

interface MenuSectionProps {
  title: string;
  children: React.ReactNode;
}

function MenuSection({ title, children }: MenuSectionProps) {
  return (
    <div className="mb-6">
      <h3 className="text-xs font-medium text-muted-foreground mb-2 px-1">{title}</h3>
      <div className="bg-card rounded-2xl p-3 soft-shadow">
        {children}
      </div>
    </div>
  );
}

export function OwnerMorePage() {
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { businessId } = useOwnerBusiness();

  const profileQuery = useQuery({
    queryKey: ['owner-profile', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, real_name')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const businessCountQuery = useQuery({
    queryKey: ['owner-businesses-count', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('businesses')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', user!.id);
      if (error) throw error;
      return count ?? 0;
    },
  });

  const businessesIdsQuery = useQuery({
    queryKey: ['owner-business-ids', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('businesses')
        .select('id')
        .eq('owner_id', user!.id);
      if (error) throw error;
      return (data ?? []).map((r) => r.id as string);
    },
  });

  const staffCountQuery = useQuery({
    queryKey: ['owner-staff-count', businessesIdsQuery.data],
    enabled: !!businessesIdsQuery.data && businessesIdsQuery.data.length > 0,
    queryFn: async () => {
      const ids = businessesIdsQuery.data ?? [];
      const { count, error } = await supabase
        .from('business_members')
        .select('id', { count: 'exact', head: true })
        .in('business_id', ids);
      if (error) throw error;
      return count ?? 0;
    },
  });

  const payrollStatusQuery = useQuery({
    queryKey: ['owner-more', 'payroll-status', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const monthDate = format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd');
      const { data, error } = await supabase.rpc('get_payroll_month_summary', {
        _business_id: businessId,
        _month: monthDate,
      });
      if (error) throw error;
      const rows = (data ?? []) as Array<{ status: 'confirmed' | 'pending'; review_required: boolean }>;
      const total = rows.length;
      const confirmed = rows.filter((r) => r.status === 'confirmed').length;
      const review = rows.filter((r) => r.review_required).length;
      return { total, confirmed, review };
    },
  });

  const handleLogout = async () => {
    await signOut();
  };

  const displayName =
    profileQuery.data?.display_name?.trim() ||
    profileQuery.data?.real_name?.trim() ||
    (user?.email ? user.email.split('@')[0] : '사장님');
  const initial = (displayName?.trim()?.[0] ?? '사').toUpperCase();

  const providerLabel = useMemo(() => {
    const providers = (user as any)?.app_metadata?.providers as string[] | undefined;
    const provider = (user as any)?.app_metadata?.provider as string | undefined;
    const p = provider ?? (Array.isArray(providers) ? providers[0] : undefined);
    if (!p) return '계정 연결됨';
    if (p === 'google') return 'Google 계정 연결됨';
    if (p === 'email') return 'EMAIL 계정 연결됨';
    return `${String(p).toUpperCase()} 계정 연결됨`;
  }, [user]);

  const businessCount = businessCountQuery.data ?? 0;
  const staffCount = staffCountQuery.data ?? 0;
  const payrollStatus = payrollStatusQuery.data;
  const payrollLabel = payrollStatus
    ? payrollStatus.total === 0
      ? '직원 없음'
      : payrollStatus.review > 0
        ? `검토 ${payrollStatus.review} · 확정 ${payrollStatus.confirmed}/${payrollStatus.total}`
        : `확정 ${payrollStatus.confirmed}/${payrollStatus.total}`
    : '불러오는 중…';

  const exportPayrollCsv = async () => {
    if (!businessId) return;
    const monthDate = format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd');
    const { data, error } = await supabase.rpc('get_payroll_month_summary', {
      _business_id: businessId,
      _month: monthDate,
    });
    if (error) throw error;

    const rows = (data ?? []) as Array<any>;
    const header = [
      'worker_id',
      'display_name',
      'work_hours',
      'base_pay',
      'holiday_pay',
      'total_pay',
      'bank_name',
      'account_number_masked',
      'status',
      'review_required',
      'incomplete_log_days',
    ];
    const escape = (v: unknown) => {
      const s = String(v ?? '');
      if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const csv = [
      header.join(','),
      ...rows.map((r) => header.map((k) => escape(r?.[k])).join(',')),
    ].join('\n');

    const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payroll_${monthDate}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <OwnerLayout title="사장님 더보기" showBusinessSelector={false}>
      <div className="p-4 pb-8">
        {/* Profile Section */}
        <div className="bg-card rounded-2xl p-5 mb-6 soft-shadow">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-primary/40 rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold text-primary">{initial}</span>
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-success rounded-full flex items-center justify-center border-2 border-background">
                <CheckCircle className="w-4 h-4 text-success-foreground" />
              </div>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold">
                  {profileQuery.isLoading ? '불러오는 중…' : displayName}
                </h2>
                <Badge variant="secondary" className="bg-primary/10 text-primary border-0">
                  인증됨
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                <LinkIcon className="w-4 h-4" />
                {providerLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Business / Team */}
        <MenuSection title="사업장 / 팀">
          <MenuItem 
            icon={<Store className="w-5 h-5" />}
            label="사업장 관리"
            value={`${businessCount}개`}
            onClick={() => navigate('/owner/businesses')}
          />
          <MenuItem 
            icon={<MapPin className="w-5 h-5" />}
            label="사업장 설정"
            onClick={() => navigate('/owner/business-settings')}
          />
          <MenuItem 
            icon={<Users className="w-5 h-5" />}
            label="구성원 및 권한"
            value={`${staffCount}명`}
            onClick={() => navigate('/owner/staff')}
          />
        </MenuSection>

        {/* Subscription & Payment */}
        <MenuSection title="구독 및 결제">
          <MenuItem 
            icon={<CreditCard className="w-5 h-5" />}
            label="내 플랜"
            onClick={() => navigate('/owner/plan')}
          />
          <MenuItem 
            icon={<Sparkles className="w-5 h-5" />}
            label="프리미엄 업그레이드"
            onClick={() => navigate('/owner/plan')}
          />
          <MenuItem 
            icon={<Receipt className="w-5 h-5" />}
            label="결제 내역"
            onClick={() => navigate('/owner/billing')}
          />
        </MenuSection>

        {/* Documents & Data */}
        <MenuSection title="문서 및 데이터">
          <MenuItem 
            icon={<FolderOpen className="w-5 h-5" />}
            label="계약서 보관함"
            onClick={() => navigate('/owner/contracts')}
          />
          <MenuItem 
            icon={<FileText className="w-5 h-5" />}
            label="정산 내역 내보내기 (CSV)"
            showArrow={false}
            showDownload={true}
            onClick={() => {
              exportPayrollCsv().catch(() => {
                // noop
              });
            }}
          />
          <MenuItem
            icon={<Wallet className="w-5 h-5" />}
            label="이번달 정산 상태"
            value={payrollLabel}
            onClick={() => navigate('/owner/payroll')}
          />
        </MenuSection>

        {/* Support & Terms */}
        <MenuSection title="고객지원 및 약관">
          <MenuItem 
            icon={<Bell className="w-5 h-5" />}
            label="공지사항"
            onClick={() => navigate('/owner/notices')}
          />
          <MenuItem 
            icon={<HelpCircle className="w-5 h-5" />}
            label="자주 묻는 질문 (FAQ)"
            onClick={() => navigate('/owner/support/faq')}
          />
          <MenuItem 
            icon={<MessageCircle className="w-5 h-5" />}
            label="문의하기"
            onClick={() => navigate('/owner/support/inquiry')}
          />
          <MenuItem 
            icon={<FileText className="w-5 h-5" />}
            label="이용약관 / 개인정보 / 위치정보 정책"
            onClick={() => navigate('/owner/terms')}
          />
        </MenuSection>

        {/* Actions */}
        <div className="space-y-3 mt-8">
          <Button 
            variant="outline" 
            className="w-full h-12 rounded-xl text-muted-foreground border-border"
            onClick={handleLogout}
          >
            <LogOut className="w-5 h-5 mr-2" />
            로그아웃
          </Button>
          <Button 
            variant="ghost" 
            className="w-full h-12 rounded-xl text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <UserX className="w-5 h-5 mr-2" />
            계정 탈퇴
          </Button>
        </div>

        {/* Version */}
        <p className="text-center text-xs text-muted-foreground mt-8">
          버전 2.4.0
        </p>
      </div>
    </OwnerLayout>
  );
}
