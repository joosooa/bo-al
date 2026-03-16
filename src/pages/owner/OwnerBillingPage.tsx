import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

export function OwnerBillingPage() {
  const { businessId } = useOwnerBusiness();

  const businessQuery = useQuery({
    queryKey: ['owner-billing-business', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('businesses')
        .select('id,plan_type,pay_cycle')
        .eq('id', businessId!)
        .single();
      if (error) throw error;
      return data as unknown as { plan_type: string | null; pay_cycle: string | null };
    },
  });

  return (
    <OwnerLayout title="결제 내역" showBusinessSelector={false}>
      <div className="px-4 py-4 space-y-4">
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">현재 설정</p>
          <p className="text-xs text-muted-foreground mt-2">
            플랜: {businessQuery.data?.plan_type ?? 'basic'} · 정산 주기: {businessQuery.data?.pay_cycle ?? 'monthly'}
          </p>
        </section>
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">결제 내역</p>
          <p className="text-sm text-muted-foreground mt-2">아직 결제 내역이 없어요.</p>
        </section>
      </div>
    </OwnerLayout>
  );
}
