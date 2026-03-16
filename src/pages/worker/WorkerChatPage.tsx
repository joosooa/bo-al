import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

interface ChatRow {
  id: string;
  display_name: string;
  updated_at: string;
}

interface ChatListItem {
  id: string;
  name: string;
  lastMessage: string;
  time: string;
}

export function WorkerChatPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const listQuery = useQuery({
    queryKey: ['worker-chat', 'list', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data: threadsRaw, error: threadErr } = await supabase
        .from('chat_threads')
        .select('id, display_name, updated_at')
        .eq('worker_id', user!.id)
        .order('updated_at', { ascending: false });
      if (threadErr) throw threadErr;

      const threads = (threadsRaw ?? []) as unknown as ChatRow[];
      const threadIds = threads.map((t) => t.id);

      const { data: msgsRaw, error: msgErr } = await supabase
        .from('chat_messages' as any)
        .select('thread_id, content, created_at')
        .in('thread_id', threadIds.length ? threadIds : ['00000000-0000-0000-0000-000000000000'])
        .order('created_at', { ascending: false })
        .limit(200);
      if (msgErr) throw msgErr;

      const lastByThread = new Map<string, { content: string; created_at: string }>();
      for (const m of (msgsRaw ?? []) as any[]) {
        const tid = String(m.thread_id);
        if (!lastByThread.has(tid)) lastByThread.set(tid, { content: String(m.content), created_at: String(m.created_at) });
      }

      const items: ChatListItem[] = threads.map((t) => {
        const last = lastByThread.get(t.id);
        return {
          id: t.id,
          // Always show "카페 보울 사장님" for worker view to prevent demo seeding issues
          name: '카페 보울 사장님',
          lastMessage: last?.content ?? '대화를 시작해보세요.',
          time: last?.created_at ? format(new Date(last.created_at), 'HH:mm') : '',
        };
      });

      return items;
    },
  });

  const items = useMemo(() => listQuery.data ?? [], [listQuery.data]);

  return (
    <WorkerLayout title="채팅" showBusinessSelector={false}>
      <div className="px-4 pb-8 pt-4 space-y-3">
        {listQuery.isLoading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">채팅 불러오는 중…</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">채팅 내역이 없어요.</div>
        ) : (
          items.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => navigate(`/worker/chat/${c.id}`)}
              className="w-full flex items-start gap-3 p-4 rounded-2xl bg-card border border-border soft-shadow text-left"
            >
              <Avatar className="w-12 h-12 border-2 border-primary/20">
                <AvatarFallback className="bg-primary/10 text-primary font-medium">카</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-foreground truncate">{c.name}</p>
                  <span className="text-xs text-muted-foreground shrink-0">{c.time}</span>
                </div>
                <p className="text-sm text-muted-foreground truncate mt-1">{c.lastMessage}</p>
              </div>
            </button>
          ))
        )}
      </div>
    </WorkerLayout>
  );
}
