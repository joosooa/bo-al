import { useState } from 'react';
import { ChevronLeft, Eye, EyeOff, Mail, Lock } from 'lucide-react';
import { z } from 'zod';

const emailSchema = z.string().email('올바른 이메일 형식을 입력해주세요');
const passwordSchema = z.string().min(6, '비밀번호는 최소 6자 이상이어야 합니다');

interface EmailAuthFormProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  onBack: () => void;
  isLoading: boolean;
  mode: 'signup' | 'login';
  onModeToggle: () => void;
}

export function EmailAuthForm({ onSubmit, onBack, isLoading, mode, onModeToggle }: EmailAuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const validate = () => {
    const newErrors: { email?: string; password?: string } = {};
    
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      newErrors.email = emailResult.error.errors[0].message;
    }

    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.errors[0].message;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      await onSubmit(email, password);
    }
  };

  return (
    <div className="min-h-screen bg-background-light flex flex-col max-w-[430px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <button 
          onClick={onBack} 
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
          aria-label="뒤로가기"
        >
          <ChevronLeft className="w-5 h-5 text-foreground" />
        </button>
        <h1 className="text-lg font-semibold text-foreground">
          {mode === 'signup' ? '회원가입' : '로그인'}
        </h1>
        <div className="w-10" />
      </div>
      
      <div className="flex-1 p-6">
        <div className="mb-8 animate-fade-in">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            {mode === 'signup' ? '이메일로 가입하기' : '이메일로 로그인'}
          </h2>
          <p className="text-muted-foreground">
            {mode === 'signup' 
              ? '이메일과 비밀번호를 입력해주세요' 
              : '가입하신 계정 정보를 입력해주세요'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 animate-slide-up">
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">이메일</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors({ ...errors, email: undefined });
                }}
                placeholder="example@email.com"
                className={`w-full h-14 pl-12 pr-4 rounded-xl bg-card border focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow ${
                  errors.email ? 'border-destructive' : 'border-border focus:border-primary'
                }`}
              />
            </div>
            {errors.email && (
              <p className="mt-2 text-sm text-destructive">{errors.email}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">비밀번호</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors({ ...errors, password: undefined });
                }}
                placeholder="비밀번호 (6자 이상)"
                className={`w-full h-14 pl-12 pr-12 rounded-xl bg-card border focus:ring-2 focus:ring-primary/20 outline-none transition-all soft-shadow ${
                  errors.password ? 'border-destructive' : 'border-border focus:border-primary'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-2 text-sm text-destructive">{errors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-14 rounded-xl font-semibold text-base bg-primary text-primary-foreground shadow-primary-glow hover:brightness-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mx-auto" />
            ) : (
              mode === 'signup' ? '가입하기' : '로그인'
            )}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-muted-foreground">
            {mode === 'signup' ? '이미 계정이 있으신가요?' : '계정이 없으신가요?'}{' '}
            <button
              onClick={onModeToggle}
              className="text-primary font-medium hover:underline"
            >
              {mode === 'signup' ? '로그인' : '회원가입'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
