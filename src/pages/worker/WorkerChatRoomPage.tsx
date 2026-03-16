import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface MessageRow {
  id: string;
  sender_role: string;
  content: string;
  created_at: string;
}

function extractContractId(content: string): string | null {
  const m = content.match(/#contract:([0-9a-fA-F-]{36})/);
  return m?.[1] ?? null;
}

export function WorkerChatRoomPage() {
  const navigate = useNavigate();
  const { chatId } = useParams<{ chatId: string }>();
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const threadQuery = useQuery({
    queryKey: ['worker-chat', 'thread', chatId],
    enabled: !!chatId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chat_threads')
        .select('id, display_name, business_id')
        .eq('id', chatId!)
        .eq('worker_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });

  const messagesQuery = useQuery({
    queryKey: ['worker-chat', 'messages', chatId],
    enabled: !!chatId && !!user?.id && !!(threadQuery.data as any)?.business_id,
    queryFn: async () => {
      const businessId = (threadQuery.data as any)?.business_id as string | undefined;
      const { data, error } = await supabase
        .from('chat_messages' as any)
        .select('id, sender_role, content, created_at')
        .eq('business_id', businessId)
        .eq('thread_id', chatId!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as MessageRow[];
    },
  });

  // Realtime subscribe (INSERT) so worker sees owner messages immediately.
  useEffect(() => {
    const businessId = (threadQuery.data as any)?.business_id as string | undefined;
    if (!businessId || !chatId || !user?.id) return;

    const channel = supabase
      .channel(`worker_chat_messages:${chatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `thread_id=eq.${chatId}`,
        },
        () => {
          messagesQuery.refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, user?.id, (threadQuery.data as any)?.business_id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesQuery.data?.length]);

  const contractLinkId = useMemo(() => {
    const rows = messagesQuery.data ?? [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const id = extractContractId(String(rows[i].content));
      if (id) return id;
    }
    return null;
  }, [messagesQuery.data]);

  const handleSend = async () => {
    if (!message.trim() || !chatId) return;
    const businessId = (threadQuery.data as any)?.business_id as string | undefined;
    if (!businessId) return;
    const content = message.trim();
    setMessage('');
    const { error } = await supabase.from('chat_messages' as any).insert({
      business_id: businessId,
      thread_id: chatId,
      sender_role: 'WORKER',
      sender_user_id: user?.id ?? null,
      content,
    });
    if (error) {
      setMessage(content);
    } else {
      messagesQuery.refetch();
    }
  };

  return (
    <WorkerLayout
      title="카페 보울 사장님"
      showBusinessSelector={false}
      showChatButton={false}
      preventScroll
      headerBottom={
        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={() => navigate('/worker/chat')}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            목록으로
          </button>
        </div>
      }
    >
      <div className="h-full flex flex-col">
        <main className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/30">
        {(messagesQuery.data ?? []).map((m) => {
          const isWorker = String(m.sender_role) === 'WORKER';
          const t = m.created_at ? format(new Date(m.created_at), 'HH:mm') : '';
          return (
            <div key={m.id} className={cn('flex', isWorker ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[260px] rounded-2xl px-4 py-2.5 text-sm', isWorker ? 'bg-primary text-primary-foreground' : 'bg-card border border-border')}>
                {String(m.content).replace(/\n?#contract:[0-9a-fA-F-]{36}/g, '')}
                <div className={cn('mt-1 text-[10px]', isWorker ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                  {t}
                </div>
              </div>
            </div>
          );
        })}

        {contractLinkId ? (
          <button
            type="button"
            onClick={() => navigate(`/worker/contracts/${contractLinkId}`)}
            className="w-full rounded-2xl bg-card border border-border soft-shadow p-4 text-left"
          >
            <p className="font-bold text-foreground">근로계약서 작성 요청</p>
            <p className="text-sm text-muted-foreground mt-1">눌러서 계약서를 작성하고 제출하세요.</p>
          </button>
        ) : null}

        <div ref={messagesEndRef} />
        </main>

        <div className="bg-background border-t border-border p-3">
          <div className="flex items-center gap-2">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="메시지를 입력하세요..."
              className="flex-1 bg-muted/50 border border-border rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <button
              type="button"
              onClick={handleSend}
              className={cn(
                'p-2.5 rounded-full',
                message.trim() ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              )}
              disabled={!message.trim()}
              aria-label="전송"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </WorkerLayout>
  );
}
