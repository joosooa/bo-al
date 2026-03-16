import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, MapPin, SlidersHorizontal } from 'lucide-react';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Slider } from '@/components/ui/slider';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { JobPostingDetailModal, type JobPostingDetail } from '@/components/hiring/JobPostingDetailModal';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { WorkerJobPostingCard, type WorkerLocalPosting } from '@/components/hiring/WorkerJobPostingCard';
import { WorkerJobApplicationItem, type JobApplicationStatus } from '@/components/hiring/WorkerJobApplicationItem';

type Weekday = '월' | '화' | '수' | '목' | '금' | '토' | '일';

interface LocalPosting {
  id: string;
  storeName: string;
  title: string;
  addressShort: string;
  distanceKm: number;
  hourlyWage: number;
  weekdays: Weekday[];
  timeRange: string;
  tags: string[];
  description: string;
  imageUrl?: string | null;
}

type LocalPostingRow = {
  id: string;
  title: string;
  store_name: string;
  address_short: string;
  hourly_wage: number;
  time_range: string;
  weekdays: number[];
  distance_km: number;
  description: string;
  tags: string[];
  image_url: string | null;
};

const weekdays: Weekday[] = ['월', '화', '수', '목', '금', '토', '일'];

const indexToWeekday: Record<number, Weekday> = {
  0: '일',
  1: '월',
  2: '화',
  3: '수',
  4: '목',
  5: '금',
  6: '토',
};

export function WorkerExplorePage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'postings' | 'applications' | 'favorites'>('postings');
  const [distanceDrawerOpen, setDistanceDrawerOpen] = useState(false);
  const [weekdayDrawerOpen, setWeekdayDrawerOpen] = useState(false);

  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(3);
  const [selectedWeekdays, setSelectedWeekdays] = useState<Weekday[]>([]);

  const [applyDialogOpen, setApplyDialogOpen] = useState(false);
  const [applyTarget, setApplyTarget] = useState<LocalPosting | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<JobPostingDetail | null>(null);

  const postingsQuery = useQuery({
    queryKey: ['worker', 'local_job_postings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('local_job_postings')
        .select(
          'id, title, store_name, address_short, hourly_wage, time_range, weekdays, distance_km, description, tags, image_url'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (data as unknown as LocalPostingRow[]).map((row) => {
        const mappedWeekdays = (row.weekdays ?? []).map((n) => indexToWeekday[n]).filter(Boolean);
        return {
          id: row.id,
          storeName: row.store_name,
          title: row.title,
          addressShort: row.address_short,
          distanceKm: Number(row.distance_km ?? 0),
          hourlyWage: row.hourly_wage,
          timeRange: row.time_range,
          weekdays: mappedWeekdays,
          tags: row.tags ?? [],
          description: row.description ?? '',
          imageUrl: row.image_url,
        } satisfies LocalPosting;
      });
    },
  });

  const favoritesQuery = useQuery({
    queryKey: ['worker', 'job_favorites', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('job_favorites')
        .select('posting_id')
        .eq('worker_id', user!.id);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.posting_id as string));
    },
  });

  type ApplicationRow = {
    id: string;
    posting_id: string;
    status: JobApplicationStatus;
    created_at: string;
    local_job_postings?: {
      id: string;
      title: string;
      store_name: string;
      address_short: string;
      hourly_wage: number;
      time_range: string;
      weekdays: number[];
      distance_km: number;
      description: string;
      tags: string[];
      image_url: string | null;
    } | null;
  };

  const applicationsQuery = useQuery({
    queryKey: ['worker', 'job_applications', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('job_applications')
        .select(
          `id, posting_id, status, created_at, local_job_postings (id, title, store_name, address_short, hourly_wage, time_range, weekdays, distance_km, description, tags, image_url)`
        )
        .eq('worker_id', user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ApplicationRow[];
    },
  });

  const applyMutation = useMutation({
    mutationFn: async (postingId: string) => {
      if (!user?.id) throw new Error('not authenticated');
      const { error } = await supabase.from('job_applications').insert({
        posting_id: postingId,
        worker_id: user.id,
        status: 'support',
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['worker', 'job_applications'] });
      toast({ title: '지원이 완료됐어요', description: '지원 내역 탭에서 상태를 확인할 수 있어요.' });
    },
    onError: (err: any) => {
      // unique 충돌(이미 지원) 케이스 포함
      toast({ title: '지원 처리 실패', description: err?.message ?? '잠시 후 다시 시도해주세요.' });
    },
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: async ({ postingId, next }: { postingId: string; next: boolean }) => {
      if (!user?.id) throw new Error('not authenticated');

      if (next) {
        const { error } = await supabase.from('job_favorites').insert({ posting_id: postingId, worker_id: user.id });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('job_favorites')
          .delete()
          .eq('posting_id', postingId)
          .eq('worker_id', user.id);
        if (error) throw error;
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['worker', 'job_favorites'] });
    },
    onError: (err: any) => {
      toast({ title: '찜 처리 실패', description: err?.message ?? '잠시 후 다시 시도해주세요.' });
    },
  });

  const localPostings = postingsQuery.data ?? [];

  const filteredLocalPostings = useMemo(() => {
    return localPostings.filter((p) => {
      const byDistance = p.distanceKm <= maxDistanceKm;
      const byWeekday = selectedWeekdays.length === 0 || selectedWeekdays.some((d) => p.weekdays.includes(d));
      return byDistance && byWeekday;
    });
  }, [localPostings, maxDistanceKm, selectedWeekdays]);

  const favoriteSet = favoritesQuery.data ?? new Set<string>();
  const appliedSet = useMemo(() => {
    const set = new Set<string>();
    (applicationsQuery.data ?? []).forEach((a) => set.add(a.posting_id));
    return set;
  }, [applicationsQuery.data]);

  const filteredFavorites = useMemo(() => {
    return filteredLocalPostings.filter((p) => favoriteSet.has(p.id));
  }, [filteredLocalPostings, favoriteSet]);

  const toggleWeekday = (d: Weekday) => {
    setSelectedWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const openDetail = (p: LocalPosting) => {
    const weekdaysLabel = p.weekdays.length ? p.weekdays.join('') : '전체';
    setDetail({
      id: p.id,
      title: p.title,
      applicantCount: 0,
      storeName: p.storeName,
      addressShort: p.addressShort,
      hourlyWage: p.hourlyWage,
      timeRange: p.timeRange,
      weekdaysLabel,
      description: p.description,
      tags: p.tags,
      imageUrl: p.imageUrl ?? null,
    });
    setDetailOpen(true);
  };

  const toWorkerPosting = (p: LocalPosting): WorkerLocalPosting => ({
    id: p.id,
    storeName: p.storeName,
    title: p.title,
    addressShort: p.addressShort,
    distanceKm: p.distanceKm,
    hourlyWage: p.hourlyWage,
    weekdaysLabel: p.weekdays.length ? p.weekdays.join('') : '전체',
    timeRange: p.timeRange,
    tags: p.tags,
    description: p.description,
    imageUrl: p.imageUrl ?? null,
  });

  const requestApply = (p: LocalPosting) => {
    setApplyTarget(p);
    setApplyDialogOpen(true);
  };

  const confirmApply = async () => {
    if (!applyTarget) return;
    await applyMutation.mutateAsync(applyTarget.id);
    setApplyDialogOpen(false);
  };

  // 탭이 바뀌면 상단 필터 드로어 닫기
  useEffect(() => {
    setDistanceDrawerOpen(false);
    setWeekdayDrawerOpen(false);
  }, [activeTab]);

  return (
    <WorkerLayout
      title="채용"
      showBusinessSelector={false}
      headerBottom={
        <div className="px-4 pt-2 pb-3">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="w-full rounded-xl bg-muted/40">
              <TabsTrigger value="postings" className="flex-1 rounded-lg">
                공고
              </TabsTrigger>
              <TabsTrigger value="applications" className="flex-1 rounded-lg">
                지원내역
              </TabsTrigger>
              <TabsTrigger value="favorites" className="flex-1 rounded-lg">
                찜
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      }
    >
      <div className="flex flex-col h-full">
        {activeTab === 'postings' ? (
          <div className="p-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="justify-between rounded-xl"
                onClick={() => setDistanceDrawerOpen(true)}
              >
                <span className="inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary" />
                  거리
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  {maxDistanceKm.toFixed(0)}km
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                className="justify-between rounded-xl"
                onClick={() => setWeekdayDrawerOpen(true)}
              >
                <span className="inline-flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-primary" />
                  요일
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  {selectedWeekdays.length ? `${selectedWeekdays.length}개` : '전체'}
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
              </Button>
            </div>
          </div>
        ) : null}

        <div className="px-4 pb-6 space-y-3 flex-1 overflow-auto">
          {postingsQuery.isLoading ? (
            <div className="p-4 bg-card rounded-xl border border-border soft-shadow text-sm text-muted-foreground">
              공고 불러오는 중…
            </div>
          ) : null}

          {activeTab === 'postings'
            ? filteredLocalPostings.map((p) => (
                <WorkerJobPostingCard
                  key={p.id}
                  posting={toWorkerPosting(p)}
                  isFavorited={favoriteSet.has(p.id)}
                  isApplied={appliedSet.has(p.id)}
                  favoriteLoading={toggleFavoriteMutation.isPending}
                  applyLoading={applyMutation.isPending}
                  onOpenDetail={() => openDetail(p)}
                  onToggleFavorite={() =>
                    toggleFavoriteMutation.mutate({ postingId: p.id, next: !favoriteSet.has(p.id) })
                  }
                  onApply={() => requestApply(p)}
                />
              ))
            : null}

          {activeTab === 'favorites'
            ? filteredFavorites.map((p) => (
                <WorkerJobPostingCard
                  key={p.id}
                  posting={toWorkerPosting(p)}
                  isFavorited={favoriteSet.has(p.id)}
                  isApplied={appliedSet.has(p.id)}
                  favoriteLoading={toggleFavoriteMutation.isPending}
                  applyLoading={applyMutation.isPending}
                  onOpenDetail={() => openDetail(p)}
                  onToggleFavorite={() =>
                    toggleFavoriteMutation.mutate({ postingId: p.id, next: !favoriteSet.has(p.id) })
                  }
                  onApply={() => requestApply(p)}
                />
              ))
            : null}

          {activeTab === 'applications'
            ? (applicationsQuery.data ?? []).map((a) => {
                const p = a.local_job_postings;
                if (!p) return null;
                return (
                  <WorkerJobApplicationItem
                    key={a.id}
                    title={p.title}
                    storeName={p.store_name}
                    addressShort={p.address_short}
                    status={a.status}
                    onOpenDetail={() => {
                      const mappedWeekdays = (p.weekdays ?? []).map((n) => indexToWeekday[n]).filter(Boolean);
                      openDetail({
                        id: p.id,
                        storeName: p.store_name,
                        title: p.title,
                        addressShort: p.address_short,
                        distanceKm: Number(p.distance_km ?? 0),
                        hourlyWage: p.hourly_wage,
                        timeRange: p.time_range,
                        weekdays: mappedWeekdays,
                        tags: p.tags ?? [],
                        description: p.description ?? '',
                        imageUrl: p.image_url,
                      });
                    }}
                  />
                );
              })
            : null}

          {/* Empty states */}
          {!postingsQuery.isLoading && activeTab === 'postings' && filteredLocalPostings.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <MapPin className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>조건에 맞는 공고가 없습니다.</p>
            </div>
          ) : null}

          {!postingsQuery.isLoading && activeTab === 'favorites' && filteredFavorites.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="font-medium">찜한 공고가 없어요.</p>
              <p className="mt-2 text-sm">공고 탭에서 ♥ 찜을 눌러보세요.</p>
            </div>
          ) : null}

          {!applicationsQuery.isLoading && activeTab === 'applications' && (applicationsQuery.data ?? []).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="font-medium">지원 내역이 없어요.</p>
              <p className="mt-2 text-sm">공고 탭에서 ‘지원하기’를 눌러보세요.</p>
            </div>
          ) : null}
        </div>
      </div>

      {/* Drawers */}
      <Drawer open={distanceDrawerOpen} onOpenChange={setDistanceDrawerOpen}>
        <DrawerContent className="bg-card border-border">
          <DrawerHeader>
            <DrawerTitle className="text-base font-bold">거리 범위</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 pb-2">
            <div className="p-4 bg-muted/40 rounded-xl border border-border">
              <p className="text-sm font-bold">{maxDistanceKm.toFixed(0)}km 이내</p>
              <p className="text-xs text-muted-foreground mt-1">현재 위치 기준으로 공고를 필터링합니다.</p>
              <div className="mt-4">
                <Slider value={[maxDistanceKm]} onValueChange={(v) => setMaxDistanceKm(v[0] ?? 3)} min={1} max={10} step={1} />
                <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                  <span>1km</span>
                  <span>10km</span>
                </div>
              </div>
            </div>
          </div>
          <DrawerFooter>
            <DrawerClose asChild>
              <Button className="rounded-xl">적용</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer open={weekdayDrawerOpen} onOpenChange={setWeekdayDrawerOpen}>
        <DrawerContent className="bg-card border-border">
          <DrawerHeader>
            <DrawerTitle className="text-base font-bold">요일</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 pb-2">
            <div className="p-4 bg-muted/40 rounded-xl border border-border">
              <div className="flex gap-3 overflow-x-auto whitespace-nowrap scrollbar-hide py-1">
                {weekdays.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleWeekday(d)}
                    className={cn(
                      'h-12 w-12 flex-shrink-0 rounded-full text-sm font-bold border transition-colors',
                      selectedWeekdays.includes(d)
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-border hover:border-primary'
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">선택하지 않으면 전체 요일로 검색됩니다.</p>
                <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setSelectedWeekdays([])}>
                  초기화
                </Button>
              </div>
            </div>
          </div>
          <DrawerFooter>
            <DrawerClose asChild>
              <Button className="rounded-xl">적용</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <JobPostingDetailModal posting={detail} open={detailOpen} onOpenChange={setDetailOpen} />

      <AlertDialog open={applyDialogOpen} onOpenChange={setApplyDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>지원하시겠어요?</AlertDialogTitle>
            <AlertDialogDescription>
              {applyTarget ? `${applyTarget.storeName} · ${applyTarget.title}` : '선택한 공고'}에 지원을 접수합니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={confirmApply} disabled={applyMutation.isPending}>
              {applyMutation.isPending ? '처리중…' : '지원하기'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </WorkerLayout>
  );
}
