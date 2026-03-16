import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Wallet, FileText, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { supabase } from '@/integrations/supabase/client';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

type PersonType = 'applicant' | 'employee';
type ChatStatus = 'applied' | 'chatting' | 'interview' | 'hired' | 'rejected';

interface ChatPerson {
  id: string;
  name: string;
  avatar?: string;
  type: PersonType;
  role: string;
  status: ChatStatus;
  lastMessage: string;
  time: string;
  unreadCount: number;
  jobPosting?: string;
  hireDate?: string;
}

const DEMO_STAFF_ORDER = ['최영철', '박영자', '이옥순', '정준하'] as const;
const DEMO_STAFF_SET = new Set<string>(DEMO_STAFF_ORDER);

const statusLabels: Record<ChatStatus, string> = {
  applied: '지원됨',
  chatting: '채팅중',
  interview: '면접 예정',
  hired: '재직중',
  rejected: '불합격',
};

export function OwnerChatPage() {
  const navigate = useNavigate();
  const { businessId } = useOwnerBusiness();
  const [activeTab, setActiveTab] = useState<'applicant' | 'employee'>('applicant');
  const [selectedPerson, setSelectedPerson] = useState<ChatPerson | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Ensure demo data exists (best-effort)
  useEffect(() => {
    if (!businessId) return;
    (async () => {
      try {
        const key = `boal_demo_seeded_${businessId}`;
        if (localStorage.getItem(key)) return;
        await supabase.functions.invoke('ensure-demo-staff');
        await supabase.functions.invoke('seed-demo-chats');
        localStorage.setItem(key, '1');
      } catch {
        // ignore
      }
    })();
  }, [businessId]);

  const { data: chatRows = [], isLoading } = useQuery({
    queryKey: ['owner-chat', 'list', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data: threadsRaw, error: threadErr } = await supabase
        .from('chat_threads' as any)
        .select('id, kind, worker_id, display_name, role_label, updated_at')
        .eq('business_id', businessId)
        .order('updated_at', { ascending: false });
      if (threadErr) throw threadErr;

      const threads = (threadsRaw ?? []) as any[];

      const threadIds = threads.map((t: any) => String(t.id));
      const { data: msgsRaw, error: msgErr } = await supabase
        .from('chat_messages' as any)
        .select('thread_id, content, created_at')
        .in('thread_id', threadIds)
        .order('created_at', { ascending: false })
        .limit(300);
      if (msgErr) throw msgErr;

      const msgs = (msgsRaw ?? []) as any[];

      const lastByThread = new Map<string, { content: string; created_at: string }>();
      for (const m of msgs) {
        const tid = String(m.thread_id);
        if (!lastByThread.has(tid)) lastByThread.set(tid, { content: String(m.content), created_at: String(m.created_at) });
      }

      const rows: ChatPerson[] = threads.map((t: any) => {
        const id = String(t.id);
        const kind = String(t.kind) as PersonType;
        const last = lastByThread.get(id);
        const lastTime = last?.created_at ? format(new Date(last.created_at), 'HH:mm') : '';

        const name = String(t.display_name);
        const role = kind === 'employee' ? '직원' : String(t.role_label ?? '지원자');
        const status: ChatStatus = kind === 'employee' ? 'hired' : 'chatting';

        return {
          id,
          name,
          type: kind,
          role,
          status,
          lastMessage: last?.content ?? '대화를 시작해보세요.',
          time: lastTime,
          unreadCount: 0,
          jobPosting: kind === 'applicant' ? String(t.role_label ?? '') : undefined,
          // extra fields stored in role/jobPosting for display; actual sheet uses other pages
          avatar: undefined,
        };
      });

      // Apply demo filtering for employees
      const filtered = rows.filter((r) => (r.type === 'employee' ? DEMO_STAFF_SET.has(String(r.name)) : true));
      filtered.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'employee' ? -1 : 1;
        if (a.type === 'employee') return DEMO_STAFF_ORDER.indexOf(a.name as any) - DEMO_STAFF_ORDER.indexOf(b.name as any);
        return a.name.localeCompare(b.name);
      });

      return filtered;
    },
  });

  const filteredChats = useMemo(() => {
    return chatRows.filter((chat) => {
      const matchesTab = activeTab === 'applicant' ? chat.type === 'applicant' : chat.type === 'employee';
      return matchesTab;
    });
  }, [activeTab, chatRows]);

  const handleChatClick = (person: ChatPerson) => {
    navigate(`/owner/chat/${person.id}`);
  };

  const handleAvatarClick = (e: React.MouseEvent, person: ChatPerson) => {
    e.stopPropagation();
    setSelectedPerson(person);
    setIsProfileOpen(true);
  };

  return (
    <OwnerLayout title="채팅" showBusinessSelector={false}>
      {/* Tab Navigation */}
      <div className="flex p-4 gap-2">
        <button
          onClick={() => setActiveTab('applicant')}
          className={cn(
            'flex-1 py-2.5 px-4 rounded-full text-sm font-medium transition-all border',
            activeTab === 'applicant'
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-background text-muted-foreground border-border hover:border-primary/50'
          )}
        >
          지원자
        </button>
        <button
          onClick={() => setActiveTab('employee')}
          className={cn(
            'flex-1 py-2.5 px-4 rounded-full text-sm font-medium transition-all border',
            activeTab === 'employee'
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-background text-muted-foreground border-border hover:border-primary/50'
          )}
        >
          직원
        </button>
      </div>

      {/* Chat List */}
      <div className="flex-1 px-4 pb-8 space-y-3">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <p>채팅 불러오는 중…</p>
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <p>채팅 내역이 없습니다</p>
          </div>
        ) : (
          filteredChats.map((chat) => (
            <div
              key={chat.id}
              onClick={() => handleChatClick(chat)}
              className="flex items-start gap-3 p-4 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all cursor-pointer"
            >
              <Avatar 
                className="w-12 h-12 border-2 border-primary/20"
                onClick={(e) => handleAvatarClick(e, chat)}
              >
                <AvatarImage src={chat.avatar} />
                <AvatarFallback className="bg-primary/10 text-primary font-medium">
                  {chat.name.slice(0, 1)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-foreground">{chat.name}</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] px-1.5 py-0',
                      chat.type === 'employee'
                        ? 'border-green-500 text-green-600 bg-green-50'
                        : 'border-primary/50 text-primary bg-primary/5'
                    )}
                  >
                    {chat.type === 'employee' ? '직원' : '지원자'}
                  </Badge>
                </div>
                {chat.type === 'employee' ? (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{chat.role}</p>
                    <p className="text-sm text-foreground/80 truncate">{chat.lastMessage}</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{chat.role}</p>
                    <p className="text-sm text-foreground/80 truncate">{chat.lastMessage}</p>
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className="text-xs text-muted-foreground">{chat.time}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Profile Sheet */}
      <Sheet open={isProfileOpen} onOpenChange={setIsProfileOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl max-w-[430px] mx-auto">
          <SheetHeader className="pb-4">
            <div className="flex items-center gap-4">
              <Avatar className="w-14 h-14 border-2 border-primary/30">
                <AvatarImage src={selectedPerson?.avatar} />
                <AvatarFallback className="bg-primary/10 text-primary text-lg font-medium">
                  {selectedPerson?.name.slice(0, 1)}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-2">
                  <SheetTitle className="text-lg">{selectedPerson?.name}</SheetTitle>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] px-1.5 py-0',
                      selectedPerson?.type === 'employee'
                        ? 'border-green-500 text-green-600 bg-green-50'
                        : 'border-primary/50 text-primary bg-primary/5'
                    )}
                  >
                    {selectedPerson?.type === 'employee' ? '직원' : '지원자'}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {selectedPerson?.role} ({selectedPerson?.type === 'employee' ? '재직중' : statusLabels[selectedPerson?.status || 'applied']})
                </p>
              </div>
            </div>
          </SheetHeader>

          <div className="space-y-3 pb-6">
            <button
              onClick={() => {
                setIsProfileOpen(false);
                navigate('/owner/attendance');
              }}
              className="flex items-center w-full p-4 rounded-xl bg-primary/5 border border-primary/10 hover:border-primary/30 transition-all"
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 mr-3">
                <Clock className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 text-left">
                <p className="font-medium text-foreground">근태 관리</p>
                <p className="text-xs text-muted-foreground">오늘의 출퇴근 기록을 확인하세요.</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </button>

            <button
              onClick={() => {
                setIsProfileOpen(false);
                navigate('/owner/payroll');
              }}
              className="flex items-center w-full p-4 rounded-xl bg-primary/5 border border-primary/10 hover:border-primary/30 transition-all"
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 mr-3">
                <Wallet className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 text-left">
                <p className="font-medium text-foreground">급여 정산</p>
                <p className="text-xs text-muted-foreground">이번 달 정산 예정 금액입니다.</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </button>

            <button
              onClick={() => {
                setIsProfileOpen(false);
                navigate('/owner/contracts');
              }}
              className="flex items-center w-full p-4 rounded-xl bg-primary/5 border border-primary/10 hover:border-primary/30 transition-all"
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 mr-3">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 text-left">
                <p className="font-medium text-foreground">전자 근로계약서</p>
                <p className="text-xs text-muted-foreground">계약서 상태 및 서명을 확인하세요.</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>

          <button
            onClick={() => setIsProfileOpen(false)}
            className="w-full py-3 text-center text-muted-foreground font-medium"
          >
            닫기
          </button>
        </SheetContent>
      </Sheet>
    </OwnerLayout>
  );
}
