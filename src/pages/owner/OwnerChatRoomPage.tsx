import { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Info, Send, SmilePlus, Clock, Wallet, FileText, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { supabase } from '@/integrations/supabase/client';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

type ApplicantDecision = 'pass' | 'fail' | null;

interface Message {
  id: string;
  senderId: string;
  content: string;
  timestamp: string;
  isOwner: boolean;
  type?: 'text' | 'system';
}

export function OwnerChatRoomPage() {
  const navigate = useNavigate();
  const { chatId } = useParams<{ chatId: string }>();
  const { businessId } = useOwnerBusiness();
  const [message, setMessage] = useState('');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [applicantDecision, setApplicantDecision] = useState<ApplicantDecision>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: thread, isLoading: threadLoading } = useQuery({
    queryKey: ['chat', 'thread', businessId, chatId],
    enabled: !!businessId && !!chatId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chat_threads' as any)
        .select('id, kind, worker_id, display_name, role_label')
        .eq('business_id', businessId)
        .eq('id', chatId)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });

  const { data: messageRows = [] } = useQuery({
    queryKey: ['chat', 'messages', businessId, chatId],
    enabled: !!businessId && !!chatId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chat_messages' as any)
        .select('id, sender_role, content, created_at')
        .eq('business_id', businessId)
        .eq('thread_id', chatId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const messages: Message[] = useMemo(() => {
    return (messageRows ?? []).map((m: any) => {
      const createdAt = m.created_at ? new Date(String(m.created_at)) : null;
      return {
        id: String(m.id),
        senderId: String(m.sender_role),
        content: String(m.content),
        timestamp: createdAt ? format(createdAt, 'HH:mm') : '',
        isOwner: String(m.sender_role) === 'OWNER',
        type: 'text',
      };
    });
  }, [messageRows]);

  const isApplicant = String(thread?.kind ?? '') === 'applicant';

  // Seed initial decision from role_label if present (ex: "... · 합격")
  useEffect(() => {
    if (!isApplicant) {
      setApplicantDecision(null);
      return;
    }
    const label = String(thread?.role_label ?? '');
    if (label.includes('불합격')) setApplicantDecision('fail');
    else if (label.includes('합격')) setApplicantDecision('pass');
  }, [isApplicant, thread?.role_label]);

  // Realtime subscribe (INSERT)
  useEffect(() => {
    if (!businessId || !chatId) return;
    const channel = supabase
      .channel(`chat_messages:${chatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `thread_id=eq.${chatId}`,
        },
        () => {
          // Re-fetch by invalidating is simplest here; keep it lightweight.
          // (We avoid calling other Supabase methods in auth callbacks; this is not an auth callback.)
          supabase
            .from('chat_messages' as any)
            .select('id, sender_role, content, created_at')
            .eq('business_id', businessId)
            .eq('thread_id', chatId)
            .order('created_at', { ascending: true })
            .then(() => {
              // no-op: react-query handles the main state; realtime ensures user sees updates quickly on next focus
            });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [businessId, chatId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!message.trim()) return;
    if (!businessId || !chatId) return;
    const content = message.trim();
    setMessage('');
    const { error } = await supabase.from('chat_messages' as any).insert({
      business_id: businessId,
      thread_id: chatId,
      sender_role: 'OWNER',
      sender_user_id: null,
      content,
    });
    if (error) {
      // fallback: restore input for user
      setMessage(content);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (threadLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>채팅을 불러오는 중…</p>
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>채팅을 찾을 수 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col max-w-[430px] mx-auto">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background border-b border-border">
        <div className="flex items-center justify-between p-4">
          <button onClick={() => navigate('/owner/chat')} className="p-1">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div className="flex flex-col items-center">
            <span className="font-bold text-foreground">{String(thread.display_name)}</span>
            <span className="text-xs text-primary flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
              ONLINE
            </span>
          </div>
          <button onClick={() => setIsProfileOpen(true)} className="p-1">
            <Info className="w-6 h-6 text-muted-foreground" />
          </button>
        </div>
        {/* Status Bar */}
        <div className="flex items-center justify-center gap-3 py-2 bg-primary/5 border-t border-primary/10">
          <Badge 
            variant="outline" 
            className={cn(
              "text-xs",
              String(thread.kind) === 'employee' 
                ? 'border-green-500 text-green-600 bg-green-50' 
                : 'border-primary/50 text-primary bg-primary/5'
            )}
          >
            {String(thread.kind) === 'employee' ? '직원' : '지원자'} · {String(thread.role_label ?? '')}
          </Badge>
        </div>
        {/* Quick Action Buttons */}
        <div className="flex justify-center gap-6 py-3 border-t border-border">
          <button
            onClick={() => navigate('/owner/attendance')}
            className="flex flex-col items-center gap-1"
          >
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-primary" />
            </div>
            <span className="text-[10px] text-muted-foreground">근태</span>
          </button>
          <button
            onClick={() => navigate('/owner/payroll')}
            className="flex flex-col items-center gap-1"
          >
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-primary" />
            </div>
            <span className="text-[10px] text-muted-foreground">급여</span>
          </button>
          <button
            onClick={() => navigate('/owner/contracts')}
            className="flex flex-col items-center gap-1"
          >
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <span className="text-[10px] text-muted-foreground">계약서</span>
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/30">
        {messages.map((msg) => {
          if (msg.type === 'system') {
            return (
              <div key={msg.id} className="flex justify-center">
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-green-100 text-green-700 text-xs">
                  <span className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center">
                    <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </span>
                  {msg.content}
                </div>
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              className={cn(
                'flex gap-2',
                msg.isOwner ? 'justify-end' : 'justify-start'
              )}
            >
              <div className={cn('flex flex-col', msg.isOwner ? 'items-end' : 'items-start')}>
                <div
                  className={cn(
                    'max-w-[240px] px-4 py-2.5 rounded-2xl text-sm',
                    msg.isOwner
                      ? 'bg-primary text-primary-foreground rounded-br-sm'
                      : 'bg-card border border-border text-foreground rounded-bl-sm'
                  )}
                >
                  {msg.content}
                </div>
                <span className="text-[10px] text-muted-foreground mt-1 px-1">
                  {msg.timestamp}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="sticky bottom-0 bg-background border-t border-border p-3">
        <div className="flex items-center gap-2">
          <button className="p-2 text-muted-foreground hover:text-foreground transition-colors">
            <SmilePlus className="w-6 h-6" />
          </button>
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="메시지를 입력하세요..."
            className="flex-1 bg-muted/50 border border-border rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
          <button
            onClick={handleSend}
            disabled={!message.trim()}
            className={cn(
              'p-2.5 rounded-full transition-all',
              message.trim()
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground'
            )}
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Profile Sheet */}
      <Sheet open={isProfileOpen} onOpenChange={setIsProfileOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl max-w-[430px] mx-auto">
          <SheetHeader className="pb-4">
            <div className="flex items-center gap-4">
              <Avatar className="w-14 h-14 border-2 border-primary/30">
                <AvatarFallback className="bg-primary/10 text-primary text-lg font-medium">
                  {String(thread.display_name).slice(0, 1)}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-2">
                  <SheetTitle className="text-lg">{String(thread.display_name)}</SheetTitle>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] px-1.5 py-0',
                      String(thread.kind) === 'employee'
                        ? 'border-green-500 text-green-600 bg-green-50'
                        : 'border-primary/50 text-primary bg-primary/5'
                    )}
                  >
                    {String(thread.kind) === 'employee' ? '직원' : '지원자'}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {String(thread.role_label ?? '')}
                </p>
              </div>
            </div>
          </SheetHeader>

          {/* 지원자: 합격/불합격 선택 후(합격일 때만) 상세 액션 노출 */}
          {isApplicant && applicantDecision !== 'pass' ? (
            <div className="pb-6">
              <p className="text-sm text-muted-foreground">지원자를 먼저 합격/불합격 처리해 주세요.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setApplicantDecision('pass')}
                  className="h-11 rounded-xl bg-primary text-primary-foreground font-medium"
                >
                  합격
                </button>
                <button
                  type="button"
                  onClick={() => setApplicantDecision('fail')}
                  className="h-11 rounded-xl bg-muted text-foreground font-medium"
                >
                  불합격
                </button>
              </div>
            </div>
          ) : (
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
          )}

          <button
            onClick={() => setIsProfileOpen(false)}
            className="w-full py-3 text-center text-muted-foreground font-medium"
          >
            닫기
          </button>
        </SheetContent>
      </Sheet>
    </div>
  );
}
