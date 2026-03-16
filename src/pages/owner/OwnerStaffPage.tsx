import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

type MemberRow = { worker_id: string };
type ProfileRow = { user_id: string; display_name: string | null; phone: string | null };
type ContractRow = { worker_id: string; hourly_wage: number; start_date: string; end_date: string | null };
type AccountRow = { worker_id: string; bank_name: string; account_number_masked: string };

type WorkerCardData = {
  id: string;
  profile: ProfileRow | null;
  contract: ContractRow | null;
  account: AccountRow | null;
};

export function OwnerStaffPage() {
  const { businessId } = useOwnerBusiness();

  const dataQuery = useQuery({
    queryKey: ['owner-staff-page', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data: members, error: memErr } = await supabase
        .from('business_members')
        .select('worker_id')
        .eq('business_id', businessId!);
      if (memErr) throw memErr;

      const workerIds = Array.from(new Set((members ?? []).map((m: any) => m.worker_id))) as string[];
      if (workerIds.length === 0) {
        return { workers: [] as WorkerCardData[] };
      }

      const [{ data: profiles, error: profErr }, { data: contracts, error: conErr }, { data: accounts, error: accErr }] =
        await Promise.all([
          supabase.from('profiles').select('user_id,display_name,phone').in('user_id', workerIds),
          supabase.from('employment_contracts').select('worker_id,hourly_wage,start_date,end_date').eq('business_id', businessId!).in('worker_id', workerIds),
          supabase.from('worker_payment_accounts').select('worker_id,bank_name,account_number_masked').eq('business_id', businessId!).in('worker_id', workerIds),
        ]);
      if (profErr) throw profErr;
      if (conErr) throw conErr;
      if (accErr) throw accErr;

      const profileMap = new Map((profiles ?? []).map((p: any) => [p.user_id as string, p as ProfileRow]));
      const contractMap = new Map((contracts ?? []).map((c: any) => [c.worker_id as string, c as ContractRow]));
      const accountMap = new Map((accounts ?? []).map((a: any) => [a.worker_id as string, a as AccountRow]));

      const workers: WorkerCardData[] = workerIds.map((id) => ({
        id,
        profile: profileMap.get(id) ?? null,
        contract: contractMap.get(id) ?? null,
        account: accountMap.get(id) ?? null,
      }));

      return { workers };
    },
  });

  return (
    <OwnerLayout title="구성원 및 권한" showBusinessSelector={false}>
      <div className="px-4 py-4">
        <section className="bg-card rounded-2xl border border-border soft-shadow">
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-bold">구성원</p>
            <p className="text-xs text-muted-foreground mt-1">
              {dataQuery.isLoading ? '불러오는 중…' : `${dataQuery.data?.workers.length ?? 0}명`}
            </p>
          </div>
          <div className="divide-y divide-border">
            {dataQuery.isLoading ? (
              <div className="p-4 text-sm text-muted-foreground">불러오는 중…</div>
            ) : (dataQuery.data?.workers.length ?? 0) === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">아직 구성원이 없어요.</div>
            ) : (
              dataQuery.data!.workers.map((w) => {
                const name = w.profile?.display_name?.trim() || '직원';
                const phone = w.profile?.phone ?? '-';
                const contract = w.contract;
                const account = w.account;
                return (
                  <div key={w.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-base font-bold truncate">{name}</p>
                        <p className="text-xs text-muted-foreground mt-1">전화: {phone}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          시급: {contract?.hourly_wage?.toLocaleString() ?? '-'}원 · 시작: {contract?.start_date ?? '-'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          계좌: {account ? `${account.bank_name} ${account.account_number_masked}` : '-'}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-bold rounded-full bg-secondary text-secondary-foreground px-3 py-1">파트타임</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </OwnerLayout>
  );
}
