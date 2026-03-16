import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export function OwnerPlanPage() {
  const { businessId } = useOwnerBusiness();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const planQuery = useQuery({
    queryKey: ['owner-plan', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('businesses')
        .select('id,plan_type')
        .eq('id', businessId!)
        .single();
      if (error) throw error;
      return data as unknown as { id: string; plan_type: string | null };
    },
  });

  const setPlan = async (plan: 'basic' | 'premium') => {
    if (!businessId) return;
    const { error } = await supabase.from('businesses').update({ plan_type: plan } as any).eq('id', businessId);
    if (error) {
      toast({ variant: 'destructive', title: '변경 실패', description: error.message });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['owner-plan'], exact: false });
    await queryClient.invalidateQueries({ queryKey: ['owner-business'], exact: false });
    toast({ title: '플랜 변경 완료', description: `${plan} 플랜으로 변경했어요.` });
  };

  const current = planQuery.data?.plan_type ?? 'basic';

  return (
    <OwnerLayout title="내 플랜" showBusinessSelector={false}>
      <div className="px-4 py-4 space-y-4">
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">현재 플랜</p>
          <p className="text-2xl font-display font-bold mt-2">{planQuery.isLoading ? '불러오는 중…' : current}</p>
          <p className="text-xs text-muted-foreground mt-2">결제 연동 전 단계라, 플랜은 설정값으로만 관리돼요.</p>
        </section>

        <section className="bg-card rounded-2xl border border-border soft-shadow p-4 space-y-2">
          <p className="text-sm font-bold">플랜 변경</p>
          <Button className="w-full rounded-xl" variant={current === 'basic' ? 'default' : 'outline'} onClick={() => setPlan('basic')}>
            Basic
          </Button>
          <Button className="w-full rounded-xl" variant={current === 'premium' ? 'default' : 'outline'} onClick={() => setPlan('premium')}>
            Premium
          </Button>
        </section>
      </div>
    </OwnerLayout>
  );
}
