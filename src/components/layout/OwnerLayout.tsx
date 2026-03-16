import { ReactNode, useEffect, useState } from 'react';
import { Home, Clock, Wallet, Search, MoreHorizontal, ChevronDown, Mail, Store } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
interface Business {
  id: string;
  name: string;
  logo_url: string | null;
}
interface NavItem {
  icon: ReactNode;
  iconFilled?: ReactNode;
  label: string;
  path: string;
}
const ownerNavItems: NavItem[] = [{
  icon: <Home className="w-6 h-6" />,
  label: '홈',
  path: '/owner'
}, {
  icon: <Clock className="w-6 h-6" />,
  label: '근태',
  path: '/owner/attendance'
}, {
  icon: <Wallet className="w-6 h-6" />,
  label: '급여',
  path: '/owner/payroll'
}, {
  icon: <Search className="w-6 h-6" />,
  label: '채용',
  path: '/owner/hiring'
}, {
  icon: <MoreHorizontal className="w-6 h-6" />,
  label: '더보기',
  path: '/owner/more'
}];
interface OwnerLayoutProps {
  children: ReactNode;
  title?: string;
  customTitle?: ReactNode;
  showBusinessSelector?: boolean;
  showChatButton?: boolean;
  preventScroll?: boolean;
  headerBottom?: ReactNode;
}
export function OwnerLayout({
  children,
  title,
  customTitle,
  showBusinessSelector = true,
  showChatButton = true,
  preventScroll = false,
  headerBottom
}: OwnerLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user
  } = useAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  useEffect(() => {
    async function fetchBusiness() {
      if (!user) return;
      const {
        data,
        error
      } = await supabase.from('businesses').select('id, name, logo_url').eq('owner_id', user.id).limit(1).single();
      if (!error && data) {
        setBusiness(data);
      }
    }
    fetchBusiness();
  }, [user]);
  const displayTitle = title || business?.name || '사업장';
  return <div className={cn("h-screen bg-background-light dark:bg-background flex flex-col max-w-[430px] mx-auto", preventScroll ? "overflow-hidden" : "overflow-auto")}>
      {/* Top App Bar */}
      <header
        className={cn(
          "sticky top-0 z-50 glass font-display",
          headerBottom ? "border-b-0" : "border-b border-border"
        )}
      >
        <div className="flex items-center px-4 py-3.5 justify-between">
          {showBusinessSelector ? <div className="flex items-center gap-2 cursor-pointer group">
              {/* Business Logo */}
              <div className="w-8 h-8 rounded-lg overflow-hidden bg-primary/10 flex items-center justify-center flex-shrink-0">
                {business?.logo_url ? <img src={business.logo_url} alt={displayTitle} className="w-full h-full object-cover" /> : <Store className="w-4 h-4 text-primary" />}
              </div>
              <h2 className="leading-tight tracking-tight text-lg font-bold">{displayTitle}</h2>
              <ChevronDown className="w-5 transition-transform group-hover:translate-y-0.5 py-0 h-[15px] mb-[5px]" />
            </div> : customTitle ? customTitle : <h2 className="text-lg font-bold leading-tight tracking-tight">{title}</h2>}
          <div className="flex items-center gap-2">
            {showChatButton ? (
              <button
                onClick={() => navigate('/owner/chat')}
                className="flex size-10 items-center justify-center rounded-full hover:bg-muted transition-colors"
                aria-label="채팅"
              >
                <Mail className="w-6 h-6" />
              </button>
            ) : null}
          </div>
        </div>

        {headerBottom ? (
          <div className="border-b border-border">{headerBottom}</div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className={cn("flex-1 pb-20", preventScroll ? "overflow-hidden" : "overflow-auto")}>
        {children}
      </main>

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-[430px] mx-auto glass border-t border-border pb-8 pt-2 z-50">
        <div className="flex justify-around items-center">
          {ownerNavItems.map(item => {
          const isActive = location.pathname === item.path;
          return <Link key={item.path} to={item.path} className={cn('flex flex-col items-center gap-1 transition-colors', isActive ? 'text-primary' : 'text-muted-foreground hover:text-primary')}>
                {item.icon}
                <span className={cn('text-[10px]', isActive ? 'font-bold' : 'font-medium')}>
                  {item.label}
                </span>
              </Link>;
        })}
        </div>
      </nav>
    </div>;
}