import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { ContractPhotoPreviewDialog } from '@/components/contracts/ContractPhotoPreviewDialog';

type ProfileRow = { user_id: string; display_name: string | null };

type ContractFormRow = {
  id: string;
  worker_id: string;
  owner_id: string;
  business_id: string;
  status: 'requested' | 'in_progress' | 'submitted' | 'finalized';
  pdf_path: string | null;
  created_at: string;
  updated_at: string;
};

export function OwnerContractsPage() {
  const { businessId, business } = useOwnerBusiness();
  const { user } = useAuth();

  const [previewWorker, setPreviewWorker] = useState<{ name: string } | null>(null);

  const contractsQuery = useQuery({
    queryKey: ['owner-contract-forms', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data: members, error: memErr } = await supabase
        .from('business_members')
        .select('worker_id')
        .eq('business_id', businessId!);
      if (memErr) throw memErr;

      const workerIds = Array.from(new Set((members ?? []).map((m: any) => String(m.worker_id))));
      if (workerIds.length === 0) return { workers: [] as Array<{ workerId: string; name: string; form: ContractFormRow | null }> };

      const [profilesRes, formsRes] = await Promise.all([
        supabase.from('profiles').select('user_id,display_name').in('user_id', workerIds),
        supabase
          .from('employment_contract_forms' as any)
          .select('id,worker_id,owner_id,business_id,status,pdf_path,created_at,updated_at')
          .eq('business_id', businessId!)
          .in('worker_id', workerIds),
      ]);

      if (profilesRes.error) throw profilesRes.error;
      if (formsRes.error) throw formsRes.error;

      const profileMap = new Map((profilesRes.data ?? []).map((p: any) => [String(p.user_id), p as ProfileRow]));
      const formMap = new Map((formsRes.data ?? []).map((f: any) => [String(f.worker_id), f as ContractFormRow]));

      const workers = workerIds
        .map((wid) => ({
          workerId: wid,
          name: profileMap.get(wid)?.display_name ?? '직원',
          form: formMap.get(wid) ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ko'));

      return { workers };
    },
  });

  const statusLabel = useMemo(
    () =>
      ({
        requested: '요청됨',
        in_progress: '작성중',
        submitted: '제출됨',
        finalized: '완료',
      }) as Record<ContractFormRow['status'], string>,
    []
  );

  const openPdf = async (path: string) => {
    const { data, error } = await supabase.storage.from('contracts').createSignedUrl(path, 60 * 10);
    if (error || !data?.signedUrl) {
      toast.error('PDF를 열 수 없어요. 잠시 후 다시 시도해 주세요.');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const requestContract = async (workerId: string, workerName: string) => {
    if (!businessId || !user?.id) return;

    try {
      // 1) upsert contract form
      const { data: formRows, error: formErr } = await (supabase as any)
        .from('employment_contract_forms')
        .upsert(
          {
            business_id: businessId,
            owner_id: user.id,
            worker_id: workerId,
            status: 'requested',
          },
          { onConflict: 'business_id,worker_id' }
        )
        .select('id')
        .limit(1);
      if (formErr) throw formErr;

      const contractId = String(formRows?.[0]?.id);
      if (!contractId) throw new Error('missing contract id');

      // 2) ensure employee thread
      const { data: thread, error: tErr } = await supabase
        .from('chat_threads')
        .select('id')
        .eq('business_id', businessId)
        .eq('worker_id', workerId)
        .eq('kind', 'employee')
        .maybeSingle();
      if (tErr && tErr.code !== 'PGRST116') throw tErr;

      const threadId = thread?.id
        ? String(thread.id)
        : await (async () => {
            const { data: created, error: cErr } = await supabase
              .from('chat_threads')
              .insert({
                business_id: businessId,
                kind: 'employee',
                worker_id: workerId,
                display_name: workerName,
                role_label: '직원',
              })
              .select('id')
              .single();
            if (cErr) throw cErr;
            return String((created as any).id);
          })();

      // 3) send message with deep link token
      const content = `근로계약서 작성 요청이 도착했어요.\n아래에서 작성해 주세요.\n#contract:${contractId}`;
      const { error: msgErr } = await supabase.from('chat_messages' as any).insert({
        business_id: businessId,
        thread_id: threadId,
        sender_role: 'OWNER',
        sender_user_id: null,
        content,
      });
      if (msgErr) throw msgErr;

      toast.success('채팅으로 계약서 작성 요청을 보냈어요.');
      contractsQuery.refetch();
    } catch (e: any) {
      toast.error('요청 전송에 실패했어요.');
      console.error(e);
    }
  };

  return (
    <OwnerLayout title="계약서 보관함" showBusinessSelector={false}>
      <ContractPhotoPreviewDialog
        open={!!previewWorker}
        onOpenChange={(next) => {
          if (!next) setPreviewWorker(null);
        }}
        workerName={previewWorker?.name ?? ''}
        businessName={business?.name}
      />
      <div className="px-4 py-4">
        <section className="bg-card rounded-2xl border border-border soft-shadow">
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-bold">근로계약서</p>
            <p className="text-xs text-muted-foreground mt-1">
              {contractsQuery.isLoading ? '불러오는 중…' : `${contractsQuery.data?.workers.length ?? 0}명`}
            </p>
          </div>
          <div className="divide-y divide-border">
            {contractsQuery.isLoading ? (
              <div className="p-4 text-sm text-muted-foreground">불러오는 중…</div>
            ) : (contractsQuery.data?.workers.length ?? 0) === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">아직 계약서가 없어요.</div>
            ) : (
              contractsQuery.data!.workers.map((w) => (
                <div key={w.workerId} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold truncate">{w.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {w.form ? `상태: ${statusLabel[w.form.status]}` : '근로계약서 없음'}
                      </p>
                    </div>

                    {!w.form ? (
                      <Button
                        size="sm"
                        className="rounded-xl"
                        onClick={() => requestContract(w.workerId, w.name)}
                      >
                        근로계약서 요청
                      </Button>
                    ) : w.form.pdf_path ? (
                      <Button size="sm" variant="outline" className="rounded-xl" onClick={() => openPdf(w.form!.pdf_path!)}>
                        PDF 보기
                      </Button>
                    ) : w.form.status === 'requested' ? (
                      <Button size="sm" variant="outline" className="rounded-xl" disabled>
                        근로계약서 요청중
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setPreviewWorker({ name: w.name })}>
                        근로계약서 보기
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </OwnerLayout>
  );
}
