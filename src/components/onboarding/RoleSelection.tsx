import { Store, UserSearch } from 'lucide-react';
import { useUserRole, UserRole } from '@/contexts/UserRoleContext';
import { useNavigate } from 'react-router-dom';

interface RoleCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  role: UserRole;
  onSelect: (role: UserRole) => void;
}

function RoleCard({ icon, title, description, role, onSelect }: RoleCardProps) {
  return (
    <div className="group relative flex items-stretch justify-between gap-4 rounded-xl bg-card p-5 soft-shadow border border-transparent hover:border-primary transition-all card-hover">
      <div className="flex flex-[2_2_0px] flex-col justify-between gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="text-primary">{icon}</div>
            <p className="text-foreground text-lg font-bold leading-tight">{title}</p>
          </div>
          <p className="text-muted-foreground text-sm font-normal leading-relaxed whitespace-pre-line">
            {description}
          </p>
        </div>
        <button
          onClick={() => onSelect(role)}
          className="flex min-w-[100px] cursor-pointer items-center justify-center overflow-hidden rounded-lg h-10 px-4 bg-primary text-primary-foreground text-sm font-semibold transition-all active:scale-95 shadow-primary-glow hover:brightness-105"
        >
          시작하기
        </button>
      </div>

      {/* Decorative Image Area */}
      <div className="w-24 h-24 sm:w-28 sm:h-28 bg-primary/10 rounded-xl flex items-center justify-center self-center overflow-hidden">
        <div className="w-full h-full flex items-center justify-center text-primary/30">
          {role === 'OWNER' ? (
            <Store className="w-16 h-16" />
          ) : (
            <UserSearch className="w-16 h-16" />
          )}
        </div>
      </div>
    </div>
  );
}

export function RoleSelection() {
  const { setUserRole } = useUserRole();
  const navigate = useNavigate();

  const handleRoleSelect = (role: UserRole) => {
    setUserRole(role);
    if (role === 'OWNER') {
      navigate('/owner');
    } else if (role === 'WORKER') {
      navigate('/worker');
    }
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background flex flex-col max-w-[430px] mx-auto">
      {/* iOS Status Bar Spacer */}
      <div className="h-12 w-full safe-area-top" />

      {/* TopAppBar (Logo Area) */}
      <div className="flex items-center p-4 pb-2 justify-between">
        <div className="w-10" /> {/* Placeholder for symmetry */}
        <h2 className="text-primary text-2xl font-display font-bold leading-tight tracking-tight flex-1 text-center">
          Bo-al
        </h2>
        <div className="w-10" /> {/* Placeholder */}
      </div>

      {/* Welcome Message */}
      <div className="px-6 pt-8 pb-4 animate-fade-in">
        <h1 className="text-foreground tracking-tight text-[28px] font-bold leading-tight mb-2 font-display">
          환영합니다!
          <br />
          당신의 역할을 선택해주세요.
        </h1>
        <p className="text-muted-foreground text-base font-normal">
          보알과 함께하는 스마트한 알바 관리의 시작
        </p>
      </div>

      {/* Role Selection Cards */}
      <div className="flex flex-col gap-4 p-6 animate-slide-up">
        {/* Owner Card */}
        <RoleCard
          icon={<Store className="w-6 h-6" />}
          title="사장님으로 시작하기"
          description={`공고 등록, 근태 관리부터\n자동 급여 정산까지 한번에`}
          role="OWNER"
          onSelect={handleRoleSelect}
        />

        {/* Worker Card */}
        <RoleCard
          icon={<UserSearch className="w-6 h-6" />}
          title="알바생으로 시작하기"
          description={`내 주변 맞춤 일자리 찾기와\n간편한 전자 계약서 작성`}
          role="WORKER"
          onSelect={handleRoleSelect}
        />
      </div>

      {/* Bottom Indicator */}
      <div className="mt-auto pb-8 flex justify-center">
        <div className="w-32 h-1.5 bg-muted rounded-full" />
      </div>
    </div>
  );
}
