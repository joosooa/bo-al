import { useMemo, useState } from 'react';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';

type NoticeRow = {
  id: string;
  title: string;
  content: string;
  created_at: string;
  created_by: string;
};

export function OwnerNoticesPage() {
  const { businessId } = useOwnerBusiness();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const canSubmit = useMemo(() => {
    return Boolean(businessId && user?.id && title.trim().length >= 1 && content.trim().length >= 1);
  }, [businessId, content, title, user?.id]);

  const { data: notices = [], isLoading } = useQuery({
    queryKey: ['notices', 'list', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('business_notices' as any)
        .select('id,title,content,created_at,created_by')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as NoticeRow[];
    },
  });

  const createNotice = async () => {
    if (!canSubmit || !businessId || !user?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('business_notices' as any).insert({
        business_id: businessId,
        title: title.trim(),
        content: content.trim(),
        created_by: user.id,
      });
      if (error) throw error;

      setTitle('');
      setContent('');
      await queryClient.invalidateQueries({ queryKey: ['notices'], exact: false });

      toast({
        title: '공지사항 등록 완료',
        description: '대시보드에 최신 공지로 반영했어요.',
      });
    } catch (e) {
      toast({
        variant: 'destructive',
        title: '공지사항 등록 실패',
        description: (e as Error).message,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerLayout title="가게 공지사항" preventScroll>
      <div className="px-3 pt-2 pb-24 h-full overflow-auto">
        {/* 작성 */}
        <section className="rounded-xl bg-card border border-border soft-shadow p-3">
          <p className="text-xs font-bold mb-2">새 공지 작성</p>
          <div className="space-y-2">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목"
              className="rounded-xl"
            />
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="내용"
              className="min-h-[120px] rounded-xl"
            />
            <Button
              type="button"
              className="w-full rounded-xl"
              disabled={!canSubmit || saving}
              onClick={createNotice}
            >
              {saving ? '등록 중…' : '등록'}
            </Button>
          </div>
        </section>

        {/* 목록 */}
        <section className="mt-3 rounded-xl bg-card border border-border soft-shadow">
          <div className="px-3 pt-3 pb-2 border-b border-border">
            <p className="text-xs font-bold">게시판</p>
            <p className="text-[11px] text-muted-foreground mt-1">
              {isLoading ? '불러오는 중…' : `${notices.length}개`}
            </p>
          </div>
          <div className="divide-y divide-border">
            {isLoading ? (
              <div className="p-3 text-xs text-muted-foreground">불러오는 중…</div>
            ) : notices.length === 0 ? (
              <div className="p-3 text-xs text-muted-foreground">아직 공지사항이 없어요.</div>
            ) : (
              notices.map((n) => (
                <article key={n.id} className="p-3">
                  <header className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-bold leading-snug truncate">{n.title}</h2>
                    <time className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                      {format(new Date(n.created_at), 'MM.dd')}
                    </time>
                  </header>
                  <p className="text-xs text-muted-foreground mt-2 whitespace-pre-wrap break-words">
                    {n.content}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </OwnerLayout>
  );
}
