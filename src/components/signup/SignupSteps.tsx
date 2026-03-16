import { useState, useRef } from 'react';
import { ChevronLeft, Store, User, CheckCircle, Smartphone, Info, ChevronRight, MapPin, Search, Check, Camera } from 'lucide-react';
import { UserRole } from '@/contexts/UserRoleContext';

// Step Progress Indicator
export function StepIndicator({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">
        {currentStep} / {totalSteps}
      </span>
    </div>
  );
}

// Header with back button
export function SignupHeader({ 
  title, 
  onBack, 
  currentStep, 
  totalSteps, 
  showProgress = true 
}: { 
  title: string; 
  onBack?: () => void; 
  currentStep?: number; 
  totalSteps?: number; 
  showProgress?: boolean;
}) {
  return (
    <div className="flex items-center justify-between p-4 border-b border-border">
      <button 
        onClick={onBack} 
        className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
        aria-label="뒤로가기"
      >
        <ChevronLeft className="w-5 h-5 text-foreground" />
      </button>
      <h1 className="text-lg font-semibold text-foreground">{title}</h1>
      {showProgress && currentStep && totalSteps ? (
        <StepIndicator currentStep={currentStep} totalSteps={totalSteps} />
      ) : (
        <div className="w-10" />
      )}
    </div>
  );
}

// Role Selection Card
interface RoleCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  selected: boolean;
  onClick: () => void;
}

export function RoleCard({ icon, title, description, selected, onClick }: RoleCardProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-4 p-5 rounded-xl border-2 transition-all soft-shadow ${
        selected 
          ? 'border-primary bg-primary/5' 
          : 'border-border bg-card hover:border-primary/50'
      }`}
    >
      <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
        selected ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'
      }`}>
        {icon}
      </div>
      <div className="flex-1 text-left">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
        selected ? 'border-primary bg-primary' : 'border-muted-foreground'
      }`}>
        {selected && <Check className="w-4 h-4 text-primary-foreground" />}
      </div>
    </button>
  );
}

// Step 1: Role Selection
interface RoleSelectionStepProps {
  selectedRole: UserRole | null;
  onRoleSelect: (role: UserRole) => void;
  onNext: () => void;
  onBack: () => void;
}

export function RoleSelectionStep({ selectedRole, onRoleSelect, onNext, onBack }: RoleSelectionStepProps) {
  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      <SignupHeader title="회원가입" onBack={onBack} showProgress={false} />
      
      <div className="flex-1 p-6">
        <div className="mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            반가워요!<br />어떤 역할을 선택할까요?
          </h2>
          <p className="text-muted-foreground">
            회원님의 역할에 맞는 서비스를 제공해 드릴게요.
          </p>
        </div>

        <div className="space-y-4 animate-slide-up">
          <RoleCard
            icon={<Store className="w-6 h-6" />}
            title="사장님"
            description="가게를 관리하고 공고를 올려요"
            selected={selectedRole === 'OWNER'}
            onClick={() => onRoleSelect('OWNER')}
          />
          
          <RoleCard
            icon={<User className="w-6 h-6" />}
            title="알바생"
            description="일자리를 찾고 근무를 기록해요"
            selected={selectedRole === 'WORKER'}
            onClick={() => onRoleSelect('WORKER')}
          />
        </div>
      </div>

      <div className="p-6 safe-area-bottom">
        <button
          onClick={onNext}
          disabled={!selectedRole}
          className={`w-full h-14 rounded-xl font-semibold text-base transition-all ${
            selectedRole
              ? 'bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105'
              : 'bg-muted text-muted-foreground cursor-not-allowed'
          }`}
        >
          다음
        </button>
      </div>
    </div>
  );
}

// Step 2: Auth Method Selection
interface AuthMethodStepProps {
  onPhoneAuth: () => void;
  onGoogleAuth: () => void;
  onEmailAuth: () => void;
  onBack: () => void;
}

export function AuthMethodStep({ onPhoneAuth, onGoogleAuth, onEmailAuth, onBack }: AuthMethodStepProps) {
  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      <SignupHeader title="회원가입" onBack={onBack} showProgress={false} />
      
      <div className="flex-1 p-6 flex flex-col">
        {/* Avatar placeholder */}
        <div className="flex justify-center mb-8">
          <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="w-12 h-12 text-primary" />
          </div>
        </div>

        <div className="text-center mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            반가워요!<br />어떻게 시작할까요?
          </h2>
          <p className="text-muted-foreground">
            원하시는 로그인 방식을 선택해주세요.
          </p>
        </div>

        <div className="space-y-3 animate-slide-up">
          <button
            onClick={onPhoneAuth}
            className="w-full h-14 rounded-xl bg-card border border-border flex items-center justify-center gap-3 soft-shadow hover:border-primary transition-all"
          >
            <Smartphone className="w-5 h-5 text-primary" />
            <span className="font-medium text-foreground">휴대폰 인증으로 계속하기</span>
          </button>

          <button
            onClick={onGoogleAuth}
            className="w-full h-14 rounded-xl bg-card border border-border flex items-center justify-center gap-3 soft-shadow hover:border-primary transition-all"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span className="font-medium text-foreground">Google로 계속하기</span>
          </button>

          <button
            onClick={onEmailAuth}
            className="w-full h-14 rounded-xl bg-card border border-border flex items-center justify-center gap-3 soft-shadow hover:border-primary transition-all"
          >
            <svg className="w-5 h-5 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <span className="font-medium text-foreground">이메일로 계속하기</span>
          </button>
        </div>

        <div className="mt-auto pt-8">
          <p className="text-center text-sm text-muted-foreground">
            계속 진행하면 Bo-al의 <span className="text-primary underline">이용약관</span> 및<br />
            <span className="text-primary underline">개인정보 처리방침</span>에 동의하게 됩니다.
          </p>
        </div>
      </div>
    </div>
  );
}

// Step 3: Basic Info
interface BasicInfoStepProps {
  realName: string;
  birthDate: string;
  onRealNameChange: (value: string) => void;
  onBirthDateChange: (value: string) => void;
  onNext: () => void;
  onBack: () => void;
  currentStep: number;
  totalSteps: number;
}

export function BasicInfoStep({ 
  realName, 
  birthDate, 
  onRealNameChange, 
  onBirthDateChange, 
  onNext, 
  onBack,
  currentStep,
  totalSteps
}: BasicInfoStepProps) {
  const isValid = realName.trim().length >= 2 && birthDate.length === 10;

  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      <SignupHeader 
        title="회원가입" 
        onBack={onBack} 
        currentStep={currentStep} 
        totalSteps={totalSteps} 
      />
      
      <div className="flex-1 p-6">
        <div className="mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            본인의 기본 정보를<br />입력해 주세요.
          </h2>
        </div>

        <div className="space-y-6 animate-slide-up">
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">실명</label>
            <input
              type="text"
              value={realName}
              onChange={(e) => onRealNameChange(e.target.value)}
              placeholder="실명을 입력해주세요"
              className="w-full h-14 px-4 rounded-xl bg-card border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">생년월일 (YYYY-MM-DD)</label>
            <div className="relative">
              <input
                type="text"
                value={birthDate}
                onChange={(e) => {
                  let value = e.target.value.replace(/[^0-9]/g, '');
                  if (value.length > 8) value = value.slice(0, 8);
                  if (value.length >= 4) value = value.slice(0, 4) + '-' + value.slice(4);
                  if (value.length >= 7) value = value.slice(0, 7) + '-' + value.slice(7);
                  onBirthDateChange(value);
                }}
                placeholder="YYYY-MM-DD"
                className="w-full h-14 px-4 rounded-xl bg-card border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow"
              />
            </div>
          </div>

          <div className="flex items-start gap-2 p-3 bg-primary/5 rounded-xl">
            <Info className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              만 14세 미만은 가입이 불가능합니다
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 safe-area-bottom">
        <button
          onClick={onNext}
          disabled={!isValid}
          className={`w-full h-14 rounded-xl font-semibold text-base transition-all ${
            isValid
              ? 'bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105'
              : 'bg-muted text-muted-foreground cursor-not-allowed'
          }`}
        >
          다음
        </button>
      </div>
    </div>
  );
}

// Step 4: Terms Agreement
interface TermsAgreementStepProps {
  agreements: {
    all: boolean;
    terms: boolean;
    privacy: boolean;
    location: boolean;
    marketing: boolean;
  };
  onAgreementChange: (key: string, value: boolean) => void;
  onNext: () => void;
  onBack: () => void;
  currentStep: number;
  totalSteps: number;
}

export function TermsAgreementStep({ 
  agreements, 
  onAgreementChange, 
  onNext, 
  onBack,
  currentStep,
  totalSteps
}: TermsAgreementStepProps) {
  const isValid = agreements.terms && agreements.privacy && agreements.location;

  const handleAllChange = (checked: boolean) => {
    onAgreementChange('all', checked);
    onAgreementChange('terms', checked);
    onAgreementChange('privacy', checked);
    onAgreementChange('location', checked);
    onAgreementChange('marketing', checked);
  };

  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      <SignupHeader 
        title="회원가입" 
        onBack={onBack} 
        currentStep={currentStep} 
        totalSteps={totalSteps} 
      />
      
      <div className="flex-1 p-6">
        <div className="mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            서비스 이용을 위해<br />약관에 동의해주세요
          </h2>
        </div>

        <div className="space-y-4 animate-slide-up">
          {/* All agree */}
          <button
            onClick={() => handleAllChange(!agreements.all)}
            className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all ${
              agreements.all ? 'border-primary bg-primary/5' : 'border-border bg-card'
            }`}
          >
            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
              agreements.all ? 'border-primary bg-primary' : 'border-muted-foreground'
            }`}>
              {agreements.all && <Check className="w-4 h-4 text-primary-foreground" />}
            </div>
            <div className="text-left">
              <p className="font-semibold text-foreground">전체 동의하기</p>
              <p className="text-sm text-muted-foreground">필수 및 선택 약관에 모두 동의합니다.</p>
            </div>
          </button>

          <div className="border-t border-border pt-4 space-y-3">
            {[
              { key: 'terms', label: '[필수] 이용약관 동의', required: true },
              { key: 'privacy', label: '[필수] 개인정보 수집 및 이용 동의', required: true },
              { key: 'location', label: '[필수] 위치정보 서비스 이용약관 동의', required: true },
              { key: 'marketing', label: '[선택] 마케팅 정보 수신 동의', required: false },
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => onAgreementChange(item.key, !agreements[item.key as keyof typeof agreements])}
                className="w-full flex items-center justify-between p-3 hover:bg-muted/50 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                    agreements[item.key as keyof typeof agreements] 
                      ? 'border-primary bg-primary' 
                      : 'border-muted-foreground'
                  }`}>
                    {agreements[item.key as keyof typeof agreements] && (
                      <Check className="w-3 h-3 text-primary-foreground" />
                    )}
                  </div>
                  <span className="text-sm text-foreground">{item.label}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-6 safe-area-bottom">
        <button
          onClick={onNext}
          disabled={!isValid}
          className={`w-full h-14 rounded-xl font-semibold text-base transition-all ${
            isValid
              ? 'bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105'
              : 'bg-muted text-muted-foreground cursor-not-allowed'
          }`}
        >
          가입 완료
        </button>
        {!isValid && (
          <p className="text-center text-sm text-muted-foreground mt-3">
            필수 항목을 모두 선택하면 버튼이 활성화됩니다.
          </p>
        )}
      </div>
    </div>
  );
}

// Step 5 (Owner): Business Registration
interface BusinessRegistrationStepProps {
  businessName: string;
  businessType: string;
  address: string;
  logoFile: File | null;
  logoPreview: string | null;
  onBusinessNameChange: (value: string) => void;
  onBusinessTypeChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onLogoChange: (file: File | null, preview: string | null) => void;
  onNext: () => void;
  onBack: () => void;
}

export function BusinessRegistrationStep({
  businessName,
  businessType,
  address,
  logoFile,
  logoPreview,
  onBusinessNameChange,
  onBusinessTypeChange,
  onAddressChange,
  onLogoChange,
  onNext,
  onBack,
}: BusinessRegistrationStepProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const businessTypes = [
    { value: 'cafe', label: '카페 / 베이커리' },
    { value: 'restaurant', label: '음식점 / 요식업' },
    { value: 'convenience', label: '편의점 / 소매점' },
    { value: 'office', label: '사무직 / 전문직' },
  ];

  const isValid = businessName.trim().length >= 2 && businessType && address.trim().length >= 5;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onLogoChange(file, reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      <SignupHeader title="사업장 생성" onBack={onBack} showProgress={false} />
      
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            사업장의 정보를<br />입력해주세요
          </h2>
          <p className="text-muted-foreground">
            사장님의 새로운 가게 정보를 설정합니다.
          </p>
        </div>

        <div className="space-y-6 animate-slide-up">
          {/* Logo Upload */}
          <div className="flex flex-col items-center">
            <label className="block text-sm font-medium text-foreground mb-3 self-start">가게 프로필 사진</label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative w-24 h-24 rounded-xl bg-card border-2 border-dashed border-border hover:border-primary transition-colors overflow-hidden group"
            >
              {logoPreview ? (
                <img src={logoPreview} alt="가게 로고" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                  <Camera className="w-8 h-8 mb-1" />
                  <span className="text-xs">사진 추가</span>
                </div>
              )}
              {logoPreview && (
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera className="w-6 h-6 text-white" />
                </div>
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <p className="text-xs text-muted-foreground mt-2">선택 사항 (등록하지 않으면 기본 이미지 사용)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">사업장명</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => onBusinessNameChange(e.target.value)}
              placeholder="사업장명을 입력해주세요"
              className="w-full h-14 px-4 rounded-xl bg-card border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">업종 선택</label>
            <select
              value={businessType}
              onChange={(e) => onBusinessTypeChange(e.target.value)}
              className="w-full h-14 px-4 rounded-xl bg-card border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow appearance-none cursor-pointer"
            >
              <option value="">업종을 선택해주세요</option>
              {businessTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">사업장 주소</label>
            <div className="relative">
              <input
                type="text"
                value={address}
                onChange={(e) => onAddressChange(e.target.value)}
                placeholder="주소를 검색해주세요"
                className="w-full h-14 px-4 pr-12 rounded-xl bg-card border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow"
              />
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 bg-primary/5 rounded-xl">
            <MapPin className="w-5 h-5 text-primary flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">GPS 출퇴근 반경 300m</p>
              <p className="text-xs text-muted-foreground">선택하신 주소를 기준으로 설정됩니다.</p>
            </div>
          </div>

          <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-xl">
            <Info className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-muted-foreground font-medium">
                급여주기는 '월급'으로 자동 설정됩니다.
              </p>
              <p className="text-xs text-muted-foreground">
                추후 설정에서 주급, 일급으로 변경 가능합니다.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 safe-area-bottom">
        <button
          onClick={onNext}
          disabled={!isValid}
          className={`w-full h-14 rounded-xl font-semibold text-base transition-all ${
            isValid
              ? 'bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105'
              : 'bg-muted text-muted-foreground cursor-not-allowed'
          }`}
        >
          사업장 생성 완료
        </button>
      </div>
    </div>
  );
}

// Step 6 (Owner): Plan Selection
interface PlanSelectionStepProps {
  selectedPlan: 'basic' | 'premium';
  onPlanSelect: (plan: 'basic' | 'premium') => void;
  onComplete: () => void;
  onBack: () => void;
}

export function PlanSelectionStep({ selectedPlan, onPlanSelect, onComplete, onBack }: PlanSelectionStepProps) {
  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      <SignupHeader title="사장님 온보딩" onBack={onBack} showProgress={false} />
      
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="text-center mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            나에게 딱 맞는<br />플랜을 선택하세요
          </h2>
          <p className="text-muted-foreground">
            매장 운영 규모에 맞춰 자유롭게 선택할 수 있습니다.
          </p>
        </div>

        <div className="space-y-4 animate-slide-up">
          {/* Basic Plan */}
          <button
            onClick={() => onPlanSelect('basic')}
            className={`w-full p-6 rounded-2xl border-2 text-left transition-all ${
              selectedPlan === 'basic' 
                ? 'border-primary bg-primary/5' 
                : 'border-border bg-card hover:border-primary/50'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-foreground">Basic</h3>
                <p className="text-sm text-muted-foreground">무료 플랜/ 0원</p>
              </div>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                selectedPlan === 'basic' ? 'border-primary bg-primary' : 'border-muted-foreground'
              }`}>
                {selectedPlan === 'basic' && <Check className="w-4 h-4 text-primary-foreground" />}
              </div>
            </div>
            <ul className="space-y-2">
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="w-4 h-4 text-success" />
                최대 1개 매장 관리
              </li>
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="w-4 h-4 text-success" />
                기본 매출 통계 리포트
              </li>
            </ul>
          </button>

          {/* Premium Plan */}
          <button
            onClick={() => onPlanSelect('premium')}
            className={`w-full p-6 rounded-2xl border-2 text-left transition-all relative ${
              selectedPlan === 'premium' 
                ? 'border-primary bg-primary/5' 
                : 'border-border bg-card hover:border-primary/50'
            }`}
          >
            <div className="absolute -top-3 left-4 px-3 py-1 bg-primary text-primary-foreground text-xs font-semibold rounded-full">
              Best Choice
            </div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-foreground">Premium</h3>
                <p className="text-sm text-muted-foreground">유료 플랜/ 월 29,000원</p>
              </div>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                selectedPlan === 'premium' ? 'border-primary bg-primary' : 'border-muted-foreground'
              }`}>
                {selectedPlan === 'premium' && <Check className="w-4 h-4 text-primary-foreground" />}
              </div>
            </div>
            <ul className="space-y-2">
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="w-4 h-4 text-success" />
                매장 무제한 등록
              </li>
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="w-4 h-4 text-success" />
                상세 AI 분석 리포트
              </li>
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="w-4 h-4 text-success" />
                통합 직원 관리 시스템
              </li>
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="w-4 h-4 text-success" />
                24/7 우선 기술 지원
              </li>
            </ul>
          </button>
        </div>
      </div>

      <div className="p-6 space-y-3 safe-area-bottom">
        {selectedPlan === 'premium' ? (
          <button
            onClick={onComplete}
            className="w-full h-14 rounded-xl font-semibold text-base bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105 transition-all"
          >
            업그레이드하고 시작하기
          </button>
        ) : (
          <button
            onClick={onComplete}
            className="w-full h-14 rounded-xl font-semibold text-base bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105 transition-all"
          >
            지금은 무료로 시작
          </button>
        )}
      </div>
    </div>
  );
}

// Step 5 (Worker): Profile Setup
interface ProfileSetupStepProps {
  bio: string;
  onBioChange: (value: string) => void;
  onComplete: () => void;
  onBack: () => void;
  currentStep: number;
  totalSteps: number;
}

export function ProfileSetupStep({ 
  bio, 
  onBioChange, 
  onComplete, 
  onBack,
  currentStep,
  totalSteps
}: ProfileSetupStepProps) {
  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      <SignupHeader 
        title="프로필 설정" 
        onBack={onBack} 
        currentStep={currentStep} 
        totalSteps={totalSteps} 
      />
      
      <div className="flex-1 p-6">
        <div className="mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            나를 잘 보여줄 수 있는<br />기본 프로필을 작성해 주세요
          </h2>
        </div>

        <div className="space-y-6 animate-slide-up">
          {/* Avatar placeholder */}
          <div className="flex justify-center">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="w-12 h-12 text-primary" />
              </div>
              <button className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">한줄소개</label>
            <textarea
              value={bio}
              onChange={(e) => onBioChange(e.target.value)}
              placeholder="나를 소개하는 한줄을 작성해주세요"
              rows={3}
              maxLength={100}
              className="w-full px-4 py-3 rounded-xl bg-card border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow resize-none"
            />
            <p className="text-right text-xs text-muted-foreground mt-1">{bio.length}/100</p>
          </div>
        </div>
      </div>

      <div className="p-6 safe-area-bottom">
        <button
          onClick={onComplete}
          className="w-full h-14 rounded-xl font-semibold text-base bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105 transition-all"
        >
          프로필 저장하고 시작하기
        </button>
      </div>
    </div>
  );
}
