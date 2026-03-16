import { useEffect, useState } from 'react';
import boalLogo from '@/assets/boal-logo.png';

interface SplashScreenProps {
  onComplete: () => void;
  duration?: number;
}

export function SplashScreen({ onComplete, duration = 2500 }: SplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onComplete, 300); // Wait for fade out animation
    }, duration);

    return () => clearTimeout(timer);
  }, [onComplete, duration]);

  return (
    <div 
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-background transition-opacity duration-300 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Subtle Background Element: Soft Radial Glow for Depth */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
        <div className="soft-glow w-[300px] h-[300px] rounded-full" />
      </div>

      {/* Central Content Area */}
      <div className="relative z-10 flex flex-col items-center justify-center mb-16 animate-fade-in">
        {/* Logo Icon */}
        <div className="mb-6 flex items-center justify-center animate-bounce-soft">
          <img
            src={boalLogo}
            alt="Bo-al 로고"
            className="w-12 h-12 object-contain"
            loading="eager"
            draggable={false}
          />
        </div>

        {/* Brand Logo Text */}
        <h1 className="text-primary tracking-tight text-5xl font-display font-bold leading-none">
          Bo-al
        </h1>

        {/* Secondary visual anchor */}
        <div className="mt-4 h-1.5 w-8 bg-primary/30 rounded-full" />
      </div>

      {/* Bottom Tagline Container */}
      <div className="absolute bottom-20 w-full px-8 text-center animate-slide-up">
        <p className="text-muted-foreground text-base font-normal leading-relaxed tracking-wide">
          사장님과 알바의 따뜻한 연결고리
        </p>

        {/* iOS Safe Area Indicator Mockup */}
        <div className="mt-12 flex justify-center">
          <div className="w-32 h-1.5 bg-muted rounded-full" />
        </div>
      </div>
    </div>
  );
}
