import { useMemo, useState } from 'react';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

type BusinessSettings = {
  id: string;
  name: string;
  gps_radius: number | null;
  pay_cycle: string | null;
  plan_type: string | null;
  address: string;
  business_type: string;
};

export function OwnerBusinessSettingsPage() {
  const { businessId } = useOwnerBusiness();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const businessQuery = useQuery({
    queryKey: ['owner-business-settings', businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('businesses')
        .select('id,name,gps_radius,pay_cycle,plan_type,address,business_type')
        .eq('id', businessId!)
        .single();
      if (error) throw error;
      return data as unknown as BusinessSettings;
    },
  });

  const [gpsRadius, setGpsRadius] = useState<string>('300');
  const [payCycle, setPayCycle] = useState<string>('monthly');
  const [saving, setSaving] = useState(false);

  useMemo(() => {
    if (!businessQuery.data) return;
    setGpsRadius(String(businessQuery.data.gps_radius ?? 300));
    setPayCycle(String(businessQuery.data.pay_cycle ?? 'monthly'));
  }, [businessQuery.data]);

  const canSave = Boolean(businessId && gpsRadius.trim());

  const save = async () => {
    if (!businessId || !canSave) return;
    setSaving(true);
    try {
      const nextRadius = Number(gpsRadius);
      const { error } = await supabase
        .from('businesses')
        .update({ gps_radius: Number.isFinite(nextRadius) ? nextRadius : 300, pay_cycle: payCycle } as any)
        .eq('id', businessId);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['owner-business-settings'], exact: false });
      await queryClient.invalidateQueries({ queryKey: ['owner-business'], exact: false });
      toast({ title: '저장 완료', description: '사업장 설정을 업데이트했어요.' });
    } catch (e) {
      toast({ variant: 'destructive', title: '저장 실패', description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerLayout title="사업장 설정" showBusinessSelector={false}>
      <div className="px-4 py-4 space-y-4">
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">기본 정보</p>
          <p className="text-xs text-muted-foreground mt-2">
            {businessQuery.isLoading ? '불러오는 중…' : businessQuery.data ? `${businessQuery.data.name} / ${businessQuery.data.business_type}` : '-'}
          </p>
          <p className="text-xs text-muted-foreground mt-1 truncate">
            {businessQuery.data?.address ?? ''}
          </p>
        </section>

        <section className="bg-card rounded-2xl border border-border soft-shadow p-4 space-y-3">
          <div>
            <p className="text-sm font-bold">근태 GPS 반경 (m)</p>
            <Input className="rounded-xl mt-2" inputMode="numeric" value={gpsRadius} onChange={(e) => setGpsRadius(e.target.value)} />
            <p className="text-xs text-muted-foreground mt-1">기본값: 300m</p>
          </div>
          <div>
            <p className="text-sm font-bold">급여 정산 주기</p>
            <Input className="rounded-xl mt-2" value={payCycle} onChange={(e) => setPayCycle(e.target.value)} placeholder="monthly" />
            <p className="text-xs text-muted-foreground mt-1">예: monthly / weekly</p>
          </div>

          <Button className="w-full rounded-xl" disabled={!canSave || saving} onClick={save}>
            {saving ? '저장 중…' : '저장'}
          </Button>
        </section>
      </div>
    </OwnerLayout>
  );
}
