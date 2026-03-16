import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ArrowLeft, Phone, ShieldCheck } from 'lucide-react';

import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const phoneSchema = z
  .string()
  .trim()
  .min(10, '휴대폰 번호를 입력해주세요.')
  .max(20, '휴대폰 번호 형식이 올바르지 않습니다.')
  .refine((v) => /^\+?[0-9\-\s()]+$/.test(v), '휴대폰 번호 형식이 올바르지 않습니다.');

const otpSchema = z
  .string()
  .trim()
  .min(4, '인증번호를 입력해주세요.')
  .max(8, '인증번호 형식이 올바르지 않습니다.')
  .refine((v) => /^[0-9]+$/.test(v), '인증번호는 숫자만 입력해주세요.');

function normalizePhone(raw: string) {
  // 최소한의 정규화: 공백/하이픈/괄호 제거
  return raw.replace(/[\s\-()]/g, '');
}

function toE164KR(raw: string) {
  const v = normalizePhone(raw);
  if (v.startsWith('+')) return v;
  // 한국 번호(010...) 입력을 E.164(+82...)로 변환
  if (v.startsWith('0')) return `+82${v.slice(1)}`;
  // 이미 국가번호 없이 들어온 경우는 그대로(사용자가 + 붙이도록 유도)
  return v;
}

export function PhoneLoginPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { requestPhoneOtp, verifyPhoneOtp } = useAuth();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ phone?: string; otp?: string }>({});

  const normalizedPhone = useMemo(() => normalizePhone(phone), [phone]);
  const e164Phone = useMemo(() => toE164KR(phone), [phone]);

  const validatePhone = () => {
    const result = phoneSchema.safeParse(phone);
    if (!result.success) {
      setErrors((prev) => ({ ...prev, phone: result.error.errors[0].message }));
      return false;
    }
    setErrors((prev) => ({ ...prev, phone: undefined }));
    return true;
  };

  const validateOtp = () => {
    const result = otpSchema.safeParse(otp);
    if (!result.success) {
      setErrors((prev) => ({ ...prev, otp: result.error.errors[0].message }));
      return false;
    }
    setErrors((prev) => ({ ...prev, otp: undefined }));
    return true;
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePhone()) return;

    setLoading(true);
    try {
      const { error } = await requestPhoneOtp(e164Phone);
      if (error) {
        const message = error.message || '';
        toast({
          variant: 'destructive',
          title: '인증번호 요청 실패',
          description:
            message.includes('E.164')
              ? '휴대폰 번호는 +82로 시작하는 국제표준(E.164) 형식이 필요해요. (예: +821012345678)'
              : message.includes('SMS provider')
                ? '현재 백엔드에서 SMS 발송 설정이 꺼져 있어요. 백엔드(Auth)에서 휴대폰/SMS 제공자 설정을 켜주세요.'
                : error.message,
        });
        return;
      }

      toast({
        title: '인증번호를 보냈어요',
        description: '문자로 받은 인증번호를 입력해주세요.',
      });
      setStep('otp');
    } catch {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '인증번호 요청 중 오류가 발생했습니다.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePhone() || !validateOtp()) return;

    setLoading(true);
    try {
      const { error } = await verifyPhoneOtp(e164Phone, otp.trim());
      if (error) {
        toast({
          variant: 'destructive',
          title: '인증 실패',
          description: error.message,
        });
        return;
      }

      toast({
        title: '로그인 성공',
        description: '환영합니다!',
      });
      navigate('/', { replace: true });
    } catch {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '인증 처리 중 오류가 발생했습니다.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="px-4 py-4 flex items-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => (step === 'otp' ? setStep('phone') : navigate('/auth'))}
          className="rounded-xl"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-xl font-bold text-foreground flex-1 text-center">휴대폰 로그인</h1>
        <div className="w-10" />
      </div>

      {/* Content */}
      <div className="flex-1 px-6 py-8 flex flex-col">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-display font-bold text-primary mb-2">Bo-al</h2>
          <p className="text-muted-foreground">사장님과 알바의 연결고리</p>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4 flex-1">
            <div className="space-y-2">
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="휴대폰 번호 (예: 01012345678)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`pl-12 h-14 rounded-xl bg-muted/50 border-0 text-base ${
                    errors.phone ? 'ring-2 ring-destructive' : ''
                  }`}
                />
              </div>
              {errors.phone && <p className="text-sm text-destructive px-2">{errors.phone}</p>}
              <p className="text-xs text-muted-foreground px-2">국내 번호(010...)는 자동으로 {e164Phone} 로 변환돼요.</p>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-14 rounded-xl text-lg font-semibold bg-primary hover:bg-primary/90 mt-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                '인증번호 받기'
              )}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4 flex-1">
            <div className="space-y-2">
              <div className="relative">
                <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="인증번호"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className={`pl-12 h-14 rounded-xl bg-muted/50 border-0 text-base ${
                    errors.otp ? 'ring-2 ring-destructive' : ''
                  }`}
                />
              </div>
              {errors.otp && <p className="text-sm text-destructive px-2">{errors.otp}</p>}
              <p className="text-xs text-muted-foreground px-2">{e164Phone} 로 전송된 인증번호를 입력해주세요.</p>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-14 rounded-xl text-lg font-semibold bg-primary hover:bg-primary/90 mt-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                '인증하고 로그인'
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={async () => {
                if (!validatePhone()) return;
                setLoading(true);
                try {
                  const { error } = await requestPhoneOtp(e164Phone);
                  if (error) {
                    toast({
                      variant: 'destructive',
                      title: '재전송 실패',
                      description:
                        error.message?.includes('SMS provider')
                          ? '현재 백엔드에서 SMS 발송 설정이 꺼져 있어요. 백엔드(Auth)에서 휴대폰/SMS 제공자 설정을 켜주세요.'
                          : error.message,
                    });
                  } else {
                    toast({ title: '인증번호를 다시 보냈어요' });
                  }
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full h-14 rounded-xl text-base font-semibold"
            >
              인증번호 다시 받기
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
