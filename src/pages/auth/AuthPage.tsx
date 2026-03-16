import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole, UserRole } from '@/contexts/UserRoleContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
  RoleSelectionStep,
  AuthMethodStep,
  BasicInfoStep,
  TermsAgreementStep,
  BusinessRegistrationStep,
  PlanSelectionStep,
  ProfileSetupStep,
} from '@/components/signup/SignupSteps';
import { EmailAuthForm } from '@/components/signup/EmailAuthForm';

type SignupStep = 
  | 'role-select' 
  | 'auth-method' 
  | 'email-auth'
  | 'basic-info' 
  | 'terms' 
  | 'business-registration' 
  | 'plan-selection'
  | 'profile-setup';

interface SignupData {
  role: UserRole | null;
  email: string;
  password: string;
  realName: string;
  birthDate: string;
  bio: string;
  businessName: string;
  businessType: string;
  businessAddress: string;
  businessLogoFile: File | null;
  businessLogoPreview: string | null;
  planType: 'basic' | 'premium';
  agreements: {
    all: boolean;
    terms: boolean;
    privacy: boolean;
    location: boolean;
    marketing: boolean;
  };
}

export function AuthPage() {
  const navigate = useNavigate();
  const { signUp, signIn, user, loading } = useAuth();
  const { setUserRole, userRole } = useUserRole();
  const { toast } = useToast();
  
  const [step, setStep] = useState<SignupStep>('role-select');
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [isLoading, setIsLoading] = useState(false);
  
  const [signupData, setSignupData] = useState<SignupData>({
    role: null,
    email: '',
    password: '',
    realName: '',
    birthDate: '',
    bio: '',
    businessName: '',
    businessType: '',
    businessAddress: '',
    businessLogoFile: null,
    businessLogoPreview: null,
    planType: 'basic',
    agreements: {
      all: false,
      terms: false,
      privacy: false,
      location: false,
      marketing: false,
    },
  });

  // If user is already logged in, redirect to appropriate dashboard
  useEffect(() => {
    if (!loading && user && userRole) {
      if (userRole === 'OWNER') {
        navigate('/owner');
      } else if (userRole === 'WORKER') {
        navigate('/worker');
      }
    }
  }, [user, userRole, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background-light flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const updateSignupData = (key: keyof SignupData, value: any) => {
    setSignupData(prev => ({ ...prev, [key]: value }));
  };

  const handleRoleSelect = (role: UserRole) => {
    updateSignupData('role', role);
  };

  const handleEmailAuth = async (email: string, password: string) => {
    setIsLoading(true);
    
    try {
      if (authMode === 'signup') {
        updateSignupData('email', email);
        updateSignupData('password', password);
        
        // Just move to next step, actual signup happens after all info is collected
        setSignupData(prev => ({ ...prev, email, password }));
        setStep('basic-info');
      } else {
        // Login flow
        const { error } = await signIn(email, password);
        
        if (error) {
          toast({
            variant: 'destructive',
            title: '로그인 실패',
            description: error.message === 'Invalid login credentials'
              ? '이메일 또는 비밀번호가 올바르지 않습니다.'
              : error.message,
          });
        } else {
          toast({
            title: '로그인 성공',
            description: '환영합니다!',
          });
          // Navigation will be handled by useEffect
        }
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '처리 중 오류가 발생했습니다.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAgreementChange = (key: string, value: boolean) => {
    const newAgreements = { ...signupData.agreements, [key]: value };
    
    // Check if all required are checked
    if (key !== 'all') {
      newAgreements.all = newAgreements.terms && newAgreements.privacy && newAgreements.location && newAgreements.marketing;
    }
    
    updateSignupData('agreements', newAgreements);
  };

  const completeSignup = async () => {
    setIsLoading(true);
    
    try {
      const { error } = await signUp(signupData.email, signupData.password, signupData.role!);
      
      if (error) {
        toast({
          variant: 'destructive',
          title: '회원가입 실패',
          description: error.message.includes('already registered')
            ? '이미 가입된 이메일입니다.'
            : error.message,
        });
        setStep('email-auth');
        return;
      }

      // Update profile with additional info
      const { data: { user: newUser } } = await supabase.auth.getUser();
      
      if (newUser) {
        await supabase
          .from('profiles')
          .update({
            real_name: signupData.realName,
            birth_date: signupData.birthDate,
            bio: signupData.bio,
            marketing_consent: signupData.agreements.marketing,
            onboarding_completed: false,
          })
          .eq('user_id', newUser.id);

        // For owner, mark that we need to continue to business registration
        if (signupData.role === 'OWNER') {
          setStep('business-registration');
        } else {
          setStep('profile-setup');
        }
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '회원가입 중 오류가 발생했습니다.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const completeBusinessRegistration = async () => {
    setIsLoading(true);
    
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      
      if (currentUser) {
        let logoUrl: string | null = null;

        // Upload logo if exists
        if (signupData.businessLogoFile) {
          const fileExt = signupData.businessLogoFile.name.split('.').pop();
          const fileName = `${currentUser.id}/${Date.now()}.${fileExt}`;
          
          const { error: uploadError, data: uploadData } = await supabase.storage
            .from('business-logos')
            .upload(fileName, signupData.businessLogoFile);

          if (!uploadError && uploadData) {
            const { data: { publicUrl } } = supabase.storage
              .from('business-logos')
              .getPublicUrl(fileName);
            logoUrl = publicUrl;
          }
        }

        const { error } = await supabase
          .from('businesses')
          .insert({
            owner_id: currentUser.id,
            name: signupData.businessName,
            business_type: signupData.businessType,
            address: signupData.businessAddress,
            plan_type: signupData.planType,
            logo_url: logoUrl,
          });

        if (error) {
          toast({
            variant: 'destructive',
            title: '오류',
            description: '사업장 등록 중 오류가 발생했습니다.',
          });
          return;
        }

        setStep('plan-selection');
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '처리 중 오류가 발생했습니다.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const completeOnboarding = async () => {
    setIsLoading(true);
    
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      
      if (currentUser) {
        // Update profile as onboarding completed
        await supabase
          .from('profiles')
          .update({
            bio: signupData.bio,
            onboarding_completed: true,
          })
          .eq('user_id', currentUser.id);

        // Update business plan if owner
        if (signupData.role === 'OWNER') {
          await supabase
            .from('businesses')
            .update({ plan_type: signupData.planType })
            .eq('owner_id', currentUser.id);
        }

        toast({
          title: '가입 완료',
          description: '환영합니다! Bo-al과 함께 시작해볼까요?',
        });

        // Navigate to appropriate dashboard
        if (signupData.role === 'OWNER') {
          navigate('/owner');
        } else {
          navigate('/worker');
        }
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '처리 중 오류가 발생했습니다.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getOwnerTotalSteps = () => 7;
  const getWorkerTotalSteps = () => 5;

  const getCurrentStepNumber = (): number => {
    const stepMap: Record<SignupStep, number> = {
      'role-select': 1,
      'auth-method': 2,
      'email-auth': 3,
      'basic-info': 4,
      'terms': 5,
      'business-registration': 6,
      'plan-selection': 7,
      'profile-setup': 5,
    };
    return stepMap[step];
  };

  // Render current step
  switch (step) {
    case 'role-select':
      return (
        <RoleSelectionStep
          selectedRole={signupData.role}
          onRoleSelect={handleRoleSelect}
          onNext={() => setStep('auth-method')}
          onBack={() => navigate(-1)}
        />
      );

    case 'auth-method':
      return (
        <AuthMethodStep
          onPhoneAuth={() => {
            toast({
              title: '준비 중',
              description: '휴대폰 인증 기능은 준비 중입니다.',
            });
          }}
          onGoogleAuth={() => {
            toast({
              title: '준비 중',
              description: 'Google 로그인 기능은 준비 중입니다.',
            });
          }}
          onEmailAuth={() => setStep('email-auth')}
          onBack={() => setStep('role-select')}
        />
      );

    case 'email-auth':
      return (
        <EmailAuthForm
          onSubmit={handleEmailAuth}
          onBack={() => setStep('auth-method')}
          isLoading={isLoading}
          mode={authMode}
          onModeToggle={() => setAuthMode(authMode === 'signup' ? 'login' : 'signup')}
        />
      );

    case 'basic-info':
      return (
        <BasicInfoStep
          realName={signupData.realName}
          birthDate={signupData.birthDate}
          onRealNameChange={(value) => updateSignupData('realName', value)}
          onBirthDateChange={(value) => updateSignupData('birthDate', value)}
          onNext={() => setStep('terms')}
          onBack={() => setStep('email-auth')}
          currentStep={getCurrentStepNumber()}
          totalSteps={signupData.role === 'OWNER' ? getOwnerTotalSteps() : getWorkerTotalSteps()}
        />
      );

    case 'terms':
      return (
        <TermsAgreementStep
          agreements={signupData.agreements}
          onAgreementChange={handleAgreementChange}
          onNext={completeSignup}
          onBack={() => setStep('basic-info')}
          currentStep={getCurrentStepNumber()}
          totalSteps={signupData.role === 'OWNER' ? getOwnerTotalSteps() : getWorkerTotalSteps()}
        />
      );

    case 'business-registration':
      return (
        <BusinessRegistrationStep
          businessName={signupData.businessName}
          businessType={signupData.businessType}
          address={signupData.businessAddress}
          logoFile={signupData.businessLogoFile}
          logoPreview={signupData.businessLogoPreview}
          onBusinessNameChange={(value) => updateSignupData('businessName', value)}
          onBusinessTypeChange={(value) => updateSignupData('businessType', value)}
          onAddressChange={(value) => updateSignupData('businessAddress', value)}
          onLogoChange={(file, preview) => {
            setSignupData(prev => ({ ...prev, businessLogoFile: file, businessLogoPreview: preview }));
          }}
          onNext={completeBusinessRegistration}
          onBack={() => setStep('terms')}
        />
      );

    case 'plan-selection':
      return (
        <PlanSelectionStep
          selectedPlan={signupData.planType}
          onPlanSelect={(plan) => updateSignupData('planType', plan)}
          onComplete={completeOnboarding}
          onBack={() => setStep('business-registration')}
        />
      );

    case 'profile-setup':
      return (
        <ProfileSetupStep
          bio={signupData.bio}
          onBioChange={(value) => updateSignupData('bio', value)}
          onComplete={completeOnboarding}
          onBack={() => setStep('terms')}
          currentStep={getCurrentStepNumber()}
          totalSteps={getWorkerTotalSteps()}
        />
      );

    default:
      return null;
  }
}
