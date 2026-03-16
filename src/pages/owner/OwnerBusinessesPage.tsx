import { useMemo, useState } from 'react';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

type BusinessRow = {
  id: string;
  name: string;
  business_type: string;
  address: string;
  gps_radius: number | null;
  pay_cycle: string | null;
  plan_type: string | null;
  join_code: string | null;
};

export function OwnerBusinessesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const canSubmit = useMemo(() => {
    return Boolean(user?.id && name.trim() && businessType.trim() && address.trim());
  }, [user?.id, name, businessType, address]);

  const businessesQuery = useQuery({
    queryKey: ['owner-businesses', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('businesses')
        .select('id,name,business_type,address,gps_radius,pay_cycle,plan_type,join_code')
        .eq('owner_id', user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as BusinessRow[];
    },
  });

  const createBusiness = async () => {
    if (!canSubmit || !user?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('businesses').insert({
        owner_id: user.id,
        name: name.trim(),
        business_type: businessType.trim(),
        address: address.trim(),
      } as any);
      if (error) throw error;
      setName('');
      setBusinessType('');
      setAddress('');
      await queryClient.invalidateQueries({ queryKey: ['owner-businesses'], exact: false });
      await queryClient.invalidateQueries({ queryKey: ['owner-business'], exact: false });
      toast({ title: '사업장 생성 완료', description: '새 사업장을 추가했어요.' });
    } catch (e) {
      toast({ variant: 'destructive', title: '사업장 생성 실패', description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerLayout title="사업장 관리" showBusinessSelector={false}>
      <div className="px-4 py-4 space-y-4">
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">새 사업장 추가</p>
          <div className="mt-3 space-y-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="사업장명" className="rounded-xl" />
            <Input value={businessType} onChange={(e) => setBusinessType(e.target.value)} placeholder="업종" className="rounded-xl" />
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="주소" className="rounded-xl" />
            <Button className="w-full rounded-xl" disabled={!canSubmit || saving} onClick={createBusiness}>
              {saving ? '추가 중…' : '추가'}
            </Button>
          </div>
        </section>

        <section className="bg-card rounded-2xl border border-border soft-shadow">
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-bold">내 사업장</p>
            <p className="text-xs text-muted-foreground mt-1">
              {businessesQuery.isLoading ? '불러오는 중…' : `${businessesQuery.data?.length ?? 0}개`}
            </p>
          </div>
          <div className="divide-y divide-border">
            {businessesQuery.isLoading ? (
              <div className="p-4 text-sm text-muted-foreground">불러오는 중…</div>
            ) : (businessesQuery.data?.length ?? 0) === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">아직 사업장이 없어요.</div>
            ) : (
              businessesQuery.data!.map((b) => (
                <div key={b.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold truncate">{b.name}</p>
                      <p className="text-xs text-muted-foreground mt-1 truncate">{b.address}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        업종: {b.business_type} · GPS: {b.gps_radius ?? 300}m · 주기: {b.pay_cycle ?? 'monthly'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">초대코드: {b.join_code ?? '-'}</p>
                    </div>
                    <span className="shrink-0 text-xs font-bold rounded-full bg-secondary text-secondary-foreground px-3 py-1">
                      {b.plan_type ?? 'basic'}
                    </span>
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
