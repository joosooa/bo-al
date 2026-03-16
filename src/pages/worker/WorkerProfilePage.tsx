import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { 
  ChevronRight, 
  User, 
  Wallet, 
  Store, 
  FileText, 
  Banknote,
  MapPin,
  Navigation,
  Camera,
  Info,
  HelpCircle,
  MessageCircle,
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
import { useNavigate } from 'react-router-dom';

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
  valueColor?: 'default' | 'success' | 'warning';
  badge?: string;
  onClick?: () => void;
  showArrow?: boolean;
}

function MenuItem({ icon, label, value, valueColor = 'default', badge, onClick, showArrow = true }: MenuItemProps) {
  const valueColorClass = {
    default: 'text-muted-foreground',
    success: 'text-success',
    warning: 'text-warning'
  };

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
        {badge && (
          <span className="bg-primary text-primary-foreground text-xs px-2 py-0.5 rounded-full font-medium">
            {badge}
          </span>
        )}
        {value && <span className={`text-sm ${valueColorClass[valueColor]}`}>{value}</span>}
        {showArrow && <ChevronRight className="w-5 h-5 text-muted-foreground" />}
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

export function WorkerProfilePage() {
  const { signOut, user } = useAuth();
  const navigate = useNavigate();

  const profileQuery = useQuery({
    queryKey: ['worker-profile', user?.id],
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

  const paymentAccountQuery = useQuery({
    queryKey: ['worker-payment-account', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      // worker는 본인 계좌만 볼 수 있음(RLS)
      const { data, error } = await supabase
        .from('worker_payment_accounts')
        .select('bank_name, account_number_masked')
        .eq('worker_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const membershipsCountQuery = useQuery({
    queryKey: ['worker-memberships-count', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('business_members')
        .select('id', { count: 'exact', head: true })
        .eq('worker_id', user!.id);
      if (error) throw error;
      return count ?? 0;
    },
  });

  const contractCountQuery = useQuery({
    queryKey: ['worker-contracts-count', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('employment_contracts')
        .select('id', { count: 'exact', head: true })
        .eq('worker_id', user!.id);
      if (error) throw error;
      return count ?? 0;
    },
  });

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  const displayName =
    profileQuery.data?.display_name?.trim() ||
    profileQuery.data?.real_name?.trim() ||
    (user?.email ? user.email.split('@')[0] : '알바생');
  const initial = (displayName?.trim()?.[0] ?? '알').toUpperCase();

  const providerLabel = (() => {
    // SDK에서 provider를 항상 보장하진 않아서 안전하게 처리
    const providers = (user as any)?.app_metadata?.providers as string[] | undefined;
    const provider = (user as any)?.app_metadata?.provider as string | undefined;
    const p = provider ?? (Array.isArray(providers) ? providers[0] : undefined);
    if (!p) return '계정 연결됨';
    if (p === 'google') return 'Google 계정 연결됨';
    return `${String(p).toUpperCase()} 계정 연결됨`;
  })();

  const bankLabel = paymentAccountQuery.data?.bank_name ?? '-';
  const workplacesCount = membershipsCountQuery.data ?? 0;
  const contractsCount = contractCountQuery.data ?? 0;

  return (
    <WorkerLayout title="더보기" showBusinessSelector={false}>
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
                <LinkIcon className="w-3.5 h-3.5" />
                {providerLabel}
              </p>
            </div>
          </div>
        </div>

        {/* My Info */}
        <MenuSection title="내 정보">
          <MenuItem 
            icon={<User className="w-5 h-5" />}
            label="프로필 설정"
          />
          <MenuItem 
            icon={<Wallet className="w-5 h-5" />}
            label="계좌 관리"
            value={bankLabel}
          />
        </MenuSection>

        {/* Work & Documents */}
        <MenuSection title="업무 및 서류">
          <MenuItem 
            icon={<Store className="w-5 h-5" />}
            label="나의 근무지"
            badge={String(workplacesCount)}
          />
          <MenuItem 
            icon={<FileText className="w-5 h-5" />}
            label="계약서 보관함"
            badge={String(contractsCount)}
            onClick={() => navigate('/worker/contracts')}
          />
          <MenuItem 
            icon={<Banknote className="w-5 h-5" />}
            label="급여 및 정산 내역"
          />
        </MenuSection>

        {/* Location & Permissions */}
        <MenuSection title="위치 및 권한">
          <MenuItem 
            icon={<MapPin className="w-5 h-5" />}
            label="지역 설정"
            value="강남구, 서초구"
          />
          <MenuItem 
            icon={<Navigation className="w-5 h-5" />}
            label="위치 권한 상태"
            value="허용됨"
            valueColor="success"
            showArrow={false}
          />
          <MenuItem 
            icon={<Camera className="w-5 h-5" />}
            label="카메라 권한 상태"
            value="미허용"
            valueColor="warning"
            showArrow={false}
          />
          <MenuItem 
            icon={<Info className="w-5 h-5" />}
            label="권한 이용 가이드"
          />
        </MenuSection>

        {/* Support & Terms */}
        <MenuSection title="고객지원 및 약관">
          <MenuItem 
            icon={<HelpCircle className="w-5 h-5" />}
            label="자주 묻는 질문 (FAQ)"
          />
          <MenuItem 
            icon={<MessageCircle className="w-5 h-5" />}
            label="1:1 문의하기"
          />
          <MenuItem 
            icon={<FileText className="w-5 h-5" />}
            label="약관 및 정책"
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
            회원 탈퇴
          </Button>
        </div>

        {/* Version */}
        <p className="text-center text-xs text-muted-foreground mt-8">
          버전 2.4.0
        </p>
      </div>
    </WorkerLayout>
  );
}
