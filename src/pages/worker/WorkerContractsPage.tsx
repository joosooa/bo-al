import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

type ContractFormRow = {
  id: string;
  status: 'requested' | 'in_progress' | 'submitted' | 'finalized';
  pdf_path: string | null;
  updated_at: string;
};

export function WorkerContractsPage() {
  const { user } = useAuth();

  const listQuery = useQuery({
    queryKey: ['worker-contract-forms', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('employment_contract_forms')
        .select('id,status,pdf_path,updated_at')
        .eq('worker_id', user!.id)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as ContractFormRow[];
    },
  });

  const openPdf = async (path: string) => {
    const { data, error } = await supabase.storage.from('contracts').createSignedUrl(path, 60 * 10);
    if (error || !data?.signedUrl) {
      toast.error('PDF를 열 수 없어요.');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const statusLabel: Record<ContractFormRow['status'], string> = {
    requested: '요청됨',
    in_progress: '작성중',
    submitted: '제출됨',
    finalized: '완료',
  };

  return (
    <WorkerLayout title="계약서 보관함" showBusinessSelector={false}>
      <div className="p-4 pb-8">
        <section className="bg-card rounded-2xl border border-border soft-shadow">
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-bold">근로계약서</p>
            <p className="text-xs text-muted-foreground mt-1">{listQuery.isLoading ? '불러오는 중…' : `${listQuery.data?.length ?? 0}건`}</p>
          </div>
          <div className="divide-y divide-border">
            {listQuery.isLoading ? (
              <div className="p-4 text-sm text-muted-foreground">불러오는 중…</div>
            ) : (listQuery.data?.length ?? 0) === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">아직 계약서가 없어요.</div>
            ) : (
              (listQuery.data ?? []).map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">근로계약서</p>
                    <p className="text-xs text-muted-foreground mt-1">상태: {statusLabel[c.status]}</p>
                  </div>
                  {c.pdf_path ? (
                    <Button size="sm" variant="outline" className="rounded-xl" onClick={() => openPdf(c.pdf_path!)}>
                      PDF 보기
                    </Button>
                  ) : (
                    <Button size="sm" className="rounded-xl" onClick={() => (window.location.href = `/worker/contracts/${c.id}`)}>
                      작성/제출
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </WorkerLayout>
  );
}
