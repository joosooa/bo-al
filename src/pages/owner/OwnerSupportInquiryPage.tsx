import { useMemo, useState } from 'react';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

type InquiryRow = {
  id: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
};

export function OwnerSupportInquiryPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const canSubmit = useMemo(() => {
    return Boolean(user?.id && subject.trim().length >= 1 && message.trim().length >= 1);
  }, [user?.id, subject, message]);

  const inquiriesQuery = useQuery({
    queryKey: ['support-inquiries', 'mine', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_inquiries' as any)
        .select('id,subject,message,status,created_at')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as unknown as InquiryRow[];
    },
  });

  const submit = async () => {
    if (!canSubmit || !user?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('support_inquiries' as any).insert({
        user_id: user.id,
        role: 'OWNER',
        subject: subject.trim(),
        message: message.trim(),
      });
      if (error) throw error;
      setSubject('');
      setMessage('');
      await queryClient.invalidateQueries({ queryKey: ['support-inquiries'], exact: false });
      toast({ title: '문의 접수 완료', description: '빠르게 확인 후 답변드릴게요.' });
    } catch (e) {
      toast({ variant: 'destructive', title: '문의 접수 실패', description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerLayout title="문의하기" showBusinessSelector={false} preventScroll>
      <div className="px-4 py-4 pb-24 h-full overflow-auto space-y-4">
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">새 문의</p>
          <div className="mt-3 space-y-2">
            <Input className="rounded-xl" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="제목" />
            <Textarea className="rounded-xl min-h-[140px]" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="문의 내용" />
            <Button className="w-full rounded-xl" disabled={!canSubmit || saving} onClick={submit}>
              {saving ? '접수 중…' : '문의 접수'}
            </Button>
          </div>
        </section>

        <section className="bg-card rounded-2xl border border-border soft-shadow">
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-bold">내 문의 내역</p>
            <p className="text-xs text-muted-foreground mt-1">
              {inquiriesQuery.isLoading ? '불러오는 중…' : `${inquiriesQuery.data?.length ?? 0}건`}
            </p>
          </div>
          <div className="divide-y divide-border">
            {inquiriesQuery.isLoading ? (
              <div className="p-4 text-sm text-muted-foreground">불러오는 중…</div>
            ) : (inquiriesQuery.data?.length ?? 0) === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">아직 문의가 없어요.</div>
            ) : (
              inquiriesQuery.data!.map((i) => (
                <div key={i.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-bold min-w-0 truncate">{i.subject}</p>
                    <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                      {format(new Date(i.created_at), 'MM.dd')}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 whitespace-pre-wrap break-words">{i.message}</p>
                  <p className="text-[11px] text-muted-foreground mt-2">상태: {i.status}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </OwnerLayout>
  );
}
