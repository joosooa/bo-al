import { useEffect, useMemo, useState } from 'react';
import { OwnerLayout } from '@/components/layout/OwnerLayout';
import { CalendarDays, ChevronDown, MapPin, MessageCircle, SlidersHorizontal, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useOwnerBusiness } from '@/hooks/useOwnerBusiness';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Slider } from '@/components/ui/slider';
import { JobPostingDetailModal, type JobPostingDetail } from '@/components/hiring/JobPostingDetailModal';

type ApplicantStatus = '지원됨' | '채팅중' | '면접' | '합격' | '불합격';

type HiringTab = '우리 동네 공고' | '내 공고 관리';

interface Applicant {
  id: string;
  name: string;
  appliedAt: string;
  introduction: string;
  tags: string[];
  status: ApplicantStatus;
  jobPostingId: string;
}

type JobPosting = JobPostingDetail;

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

const mockJobPostings: JobPosting[] = [
  {
    id: '1',
    title: '홀서빙 및 매장관리',
    applicantCount: 5,
    storeName: '카페 보알',
    addressShort: '합정동',
    hourlyWage: 12000,
    timeRange: '12:00~18:00',
    weekdaysLabel: '월/수/금',
    description: '손님 응대, 테이블 정리, 간단한 음료 준비를 도와주세요.\n초보도 가능하며, 친절하게 안내해드립니다.',
    tags: ['초보 가능', '식사 제공'],
    imageUrl:
      'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: '2',
    title: '주방 보조 (오전)',
    applicantCount: 3,
    storeName: '카페 보알',
    addressShort: '합정동',
    hourlyWage: 11000,
    timeRange: '09:00~13:00',
    weekdaysLabel: '화/목',
    description: '재료 손질 및 설거지, 간단한 조리를 보조합니다.\n정리정돈을 잘 하시는 분 환영!',
    tags: ['오전', '주방'],
    imageUrl:
      'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: '3',
    title: '카페 바리스타 (주말)',
    applicantCount: 2,
    storeName: '카페 보알',
    addressShort: '합정동',
    hourlyWage: 13000,
    timeRange: '10:00~17:00',
    weekdaysLabel: '토/일',
    description: '주말 바리스타 포지션입니다.\n기본 음료 제조 및 매장 운영을 함께 합니다.',
    tags: ['주말', '경력 우대'],
    imageUrl:
      'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=1200&q=80',
  },
];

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

const mockApplicants: Applicant[] = [
  {
    id: '1',
    name: '김알바',
    appliedAt: '어제 지원',
    introduction: '"카페 경력 2년, 성실합니다."',
    tags: ['월수금 가능', '오후 시간 협의'],
    status: '합격',
    jobPostingId: '1',
  },
  {
    id: '2',
    name: '이정원',
    appliedAt: '3일 전 지원',
    introduction: '"친절한 서비스 마인드 보유하고 있습니다."',
    tags: ['평일 오전', '6개월 이상'],
    status: '지원됨',
    jobPostingId: '1',
  },
  {
    id: '3',
    name: '박서연',
    appliedAt: '5일 전 지원',
    introduction: '"주말 근무 선호합니다."',
    tags: ['주말 가능', '장기 근무'],
    status: '면접',
    jobPostingId: '1',
  },
];

const statusFilters: ApplicantStatus[] = ['지원됨', '채팅중', '면접', '합격', '불합격'];

const statusColors: Record<ApplicantStatus, string> = {
  '지원됨': 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  '채팅중': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  '면접': 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  '합격': 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  '불합격': 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

export function OwnerHiringPage() {
  const navigate = useNavigate();
  const { businessId } = useOwnerBusiness();
  const [activeTab, setActiveTab] = useState<HiringTab>('내 공고 관리');
  const [selectedJobPosting, setSelectedJobPosting] = useState<JobPosting>(mockJobPostings[0]);
  const [selectedFilters, setSelectedFilters] = useState<ApplicantStatus[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>(mockApplicants);
  const [statusChangeDialogOpen, setStatusChangeDialogOpen] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);
  const [applicantsDrawerOpen, setApplicantsDrawerOpen] = useState(false);
  const [openingApplicantId, setOpeningApplicantId] = useState<string | null>(null);

  const [distanceDrawerOpen, setDistanceDrawerOpen] = useState(false);
  const [weekdayDrawerOpen, setWeekdayDrawerOpen] = useState(false);

  const [postingDetailOpen, setPostingDetailOpen] = useState(false);
  const [postingDetail, setPostingDetail] = useState<JobPosting | null>(null);

  const [localPostingDetailOpen, setLocalPostingDetailOpen] = useState(false);
  const [localPostingDetail, setLocalPostingDetail] = useState<JobPostingDetail | null>(null);

  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(3);
  const [selectedWeekdays, setSelectedWeekdays] = useState<Weekday[]>([]);

  const [localPostings, setLocalPostings] = useState<LocalPosting[]>([]);
  const [localPostingsLoading, setLocalPostingsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchLocalPostings() {
      setLocalPostingsLoading(true);
      const { data, error } = await supabase
        .from('local_job_postings')
        .select('id, title, store_name, address_short, hourly_wage, time_range, weekdays, distance_km, description, tags, image_url')
        .order('created_at', { ascending: false });

      if (!cancelled) {
        if (!error && data) {
          const mapped = (data as unknown as LocalPostingRow[]).map((row) => {
            const mappedWeekdays = (row.weekdays ?? [])
              .map((n) => indexToWeekday[n])
              .filter(Boolean);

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
          setLocalPostings(mapped);
        }
        setLocalPostingsLoading(false);
      }
    }

    fetchLocalPostings();
    return () => {
      cancelled = true;
    };
  }, []);

  const tabs = useMemo(
    () =>
      ([
        { key: '우리 동네 공고' as const, label: '우리 동네 공고' },
        { key: '내 공고 관리' as const, label: '내 공고 관리' },
      ] satisfies Array<{ key: HiringTab; label: string }>),
    []
  );

  const filteredApplicants = applicants.filter(a => {
    const matchesJob = a.jobPostingId === selectedJobPosting.id;
    const matchesFilter = selectedFilters.length === 0 || selectedFilters.includes(a.status);
    return matchesJob && matchesFilter;
  });

  const filteredLocalPostings = useMemo(() => {
    return localPostings.filter(p => {
      const byDistance = p.distanceKm <= maxDistanceKm;
      const byWeekday =
        selectedWeekdays.length === 0 || selectedWeekdays.some(d => p.weekdays.includes(d));
      return byDistance && byWeekday;
    });
  }, [localPostings, maxDistanceKm, selectedWeekdays]);

  const toggleFilter = (filter: ApplicantStatus) => {
    setSelectedFilters(prev => 
      prev.includes(filter) 
        ? prev.filter(f => f !== filter)
        : [...prev, filter]
    );
  };

  const handleStatusChange = (applicant: Applicant, newStatus: ApplicantStatus) => {
    setApplicants(prev => 
      prev.map(a => a.id === applicant.id ? { ...a, status: newStatus } : a)
    );
    setStatusChangeDialogOpen(false);
    setSelectedApplicant(null);
  };

  const openStatusChangeDialog = (applicant: Applicant) => {
    setSelectedApplicant(applicant);
    setStatusChangeDialogOpen(true);
  };

  const toggleWeekday = (d: Weekday) => {
    setSelectedWeekdays(prev => (prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]));
  };

  const openLocalPostingDetail = (p: LocalPosting) => {
    const weekdaysLabel = p.weekdays.length ? p.weekdays.join('') : '전체';
    setLocalPostingDetail({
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
    setLocalPostingDetailOpen(true);
  };

  const openApplicantChat = async (applicant: Applicant) => {
    if (!businessId) {
      navigate('/owner/chat');
      return;
    }

    setOpeningApplicantId(applicant.id);

    // Find (or create) an applicant 1:1 thread by display_name
    const { data: existing, error: findErr } = await supabase
      .from('chat_threads' as any)
      .select('id')
      .eq('business_id', businessId)
      .eq('kind', 'applicant')
      .eq('display_name', applicant.name)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (findErr) {
      setOpeningApplicantId(null);
      navigate('/owner/chat');
      return;
    }

    let threadId = (existing as any)?.id as string | undefined;
    if (!threadId) {
      const { data: created, error: createErr } = await supabase
        .from('chat_threads' as any)
        .insert({
          business_id: businessId,
          kind: 'applicant',
          worker_id: null,
          display_name: applicant.name,
          role_label: '지원자',
        })
        .select('id')
        .single();
      if (createErr) {
        setOpeningApplicantId(null);
        navigate('/owner/chat');
        return;
      }
      threadId = (created as any)?.id as string | undefined;
    }

    setOpeningApplicantId(null);
    if (threadId) {
      setApplicantsDrawerOpen(false);
      navigate(`/owner/chat/${threadId}`);
    }
  };

  return (
    <OwnerLayout
      title="채용 관리"
      showBusinessSelector={false}
      headerBottom={
        <div className="flex">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key);
                setApplicantsDrawerOpen(false);
              }}
              className={cn(
                'relative flex-1 py-3 text-center font-medium transition-colors',
                activeTab === t.key ? 'text-primary' : 'text-muted-foreground',
                activeTab === t.key
                  ? 'after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-primary'
                  : null
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-col h-full">
        {/* 내 공고 관리 */}
        {activeTab === '내 공고 관리' ? (
          <div className="flex-1 overflow-y-auto">
            <div className="p-4">
              <div className="space-y-3">
                {mockJobPostings.map(posting => (
                  <div
                    key={posting.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setPostingDetail(posting);
                      setPostingDetailOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        setPostingDetail(posting);
                        setPostingDetailOpen(true);
                      }
                    }}
                    className="p-4 bg-card rounded-xl border border-border soft-shadow cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-bold">{posting.title}</h3>
                        <p className="text-sm text-muted-foreground">지원자 {posting.applicantCount}명</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        onClick={(e) => {
                          // 카드 클릭(상세보기)와 분리
                          e.stopPropagation();
                          setSelectedJobPosting(posting);
                          setSelectedFilters([]);
                          setApplicantsDrawerOpen(true);
                        }}
                      >
                        지원자 보기
                      </Button>
                    </div>
                  </div>
                ))}

                {/* Add New Job Posting CTA */}
                <Button
                  className="w-full rounded-xl h-14 border-dashed border-2 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  variant="outline"
                >
                  + 새 공고 등록하기
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* 우리 동네 공고 */
          <div className="flex-1 overflow-y-auto">
            {/* Filters */}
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

            {/* Local postings */}
            <div className="px-4 pb-6 space-y-3">
              {localPostingsLoading ? (
                <div className="p-4 bg-card rounded-xl border border-border soft-shadow text-sm text-muted-foreground">
                  공고 불러오는 중…
                </div>
              ) : null}

              {filteredLocalPostings.map(p => (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openLocalPostingDetail(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') openLocalPostingDetail(p);
                  }}
                  className="p-4 bg-card rounded-xl border border-border soft-shadow cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-20 w-20 overflow-hidden rounded-xl border border-border bg-muted/30 flex-shrink-0">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={`${p.storeName} 공고 이미지`}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : null}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">
                        {p.storeName} · {p.addressShort}
                      </p>
                      <h3 className="font-bold truncate">{p.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">시급 {p.hourlyWage.toLocaleString()}원</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {p.weekdays.join('')} · {p.timeRange}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">약 {p.distanceKm.toFixed(1)}km</p>

                      {p.tags.length ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {p.tags.map(tag => (
                            <span
                              key={tag}
                              className="px-2 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}

              {!localPostingsLoading && filteredLocalPostings.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <MapPin className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>조건에 맞는 공고가 없습니다.</p>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Status Change Dialog */}
      <Dialog open={statusChangeDialogOpen} onOpenChange={setStatusChangeDialogOpen}>
        <DialogContent className="max-w-[350px] rounded-xl">
          <DialogHeader>
            <DialogTitle>상태 변경</DialogTitle>
          </DialogHeader>
          {selectedApplicant && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground mb-4">
                <span className="font-medium text-foreground">{selectedApplicant.name}</span>님의 상태를 변경합니다.
              </p>
              {statusFilters.map(status => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(selectedApplicant, status)}
                  className={cn(
                    'w-full p-3 rounded-xl text-left transition-colors border',
                    selectedApplicant.status === status
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-muted/50 border-border hover:bg-muted'
                  )}
                >
                  <span className={cn(
                    'px-2 py-0.5 rounded-full text-xs font-medium mr-2',
                    statusColors[status]
                  )}>
                    {status}
                  </span>
                  {selectedApplicant.status === status && (
                    <span className="text-xs text-muted-foreground">(현재 상태)</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 우리 동네 공고: 거리 선택 */}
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
                <Slider
                  value={[maxDistanceKm]}
                  onValueChange={(v) => setMaxDistanceKm(v[0] ?? 3)}
                  min={1}
                  max={10}
                  step={1}
                />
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

      {/* 우리 동네 공고: 요일 선택 */}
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => setSelectedWeekdays([])}
                >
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

      {/* 내 공고 상세(나오늘 스타일) */}
      <JobPostingDetailModal posting={postingDetail} open={postingDetailOpen} onOpenChange={setPostingDetailOpen} />

      {/* 우리 동네 공고 상세 */}
      <JobPostingDetailModal
        posting={localPostingDetail}
        open={localPostingDetailOpen}
        onOpenChange={setLocalPostingDetailOpen}
      />

      {/* 내 공고: 지원자 보기 (거리/요일과 동일한 Drawer 스타일) */}
      <Drawer open={applicantsDrawerOpen} onOpenChange={setApplicantsDrawerOpen}>
        <DrawerContent className="bg-card border-border">
          <DrawerHeader>
            <DrawerTitle className="text-base font-bold">지원자</DrawerTitle>
          </DrawerHeader>

          <div className="px-4 pb-2">
            {/* Job Posting Selector */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center justify-between w-full px-4 py-3 bg-muted/50 rounded-xl border border-border hover:bg-muted transition-colors">
                  <span className="font-medium">{selectedJobPosting.title}</span>
                  <ChevronDown className="w-5 h-5 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[calc(100vw-2rem)] max-w-[398px]">
                {mockJobPostings.map(posting => (
                  <DropdownMenuItem
                    key={posting.id}
                    onClick={() => {
                      setSelectedJobPosting(posting);
                      setSelectedFilters([]);
                    }}
                    className="flex justify-between"
                  >
                    <span>{posting.title}</span>
                    <span className="text-muted-foreground text-sm">{posting.applicantCount}명</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Status Filters */}
            <div className="flex gap-2 mt-3 overflow-x-auto scrollbar-hide">
              {statusFilters.map(filter => (
                <button
                  key={filter}
                  onClick={() => toggleFilter(filter)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors border',
                    selectedFilters.includes(filter)
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background border-border text-muted-foreground hover:border-primary'
                  )}
                >
                  {filter}
                </button>
              ))}
            </div>

            {/* Applicant List */}
            <div className="mt-4 space-y-3 max-h-[52vh] overflow-auto">
              {filteredApplicants.map(applicant => (
                <div key={applicant.id} className="p-4 bg-card rounded-xl border border-border soft-shadow">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{applicant.name}</span>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-xs font-medium',
                            statusColors[applicant.status]
                          )}
                        >
                          {applicant.status}
                        </span>
                      </div>
                      <span className="text-sm text-muted-foreground">{applicant.appliedAt}</span>
                    </div>
                  </div>

                  <p className="text-sm text-foreground/80 mb-3">{applicant.introduction}</p>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {applicant.tags.map(tag => (
                      <span
                        key={tag}
                        className="px-2 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 rounded-full gap-1"
                      disabled={openingApplicantId === applicant.id}
                      onClick={() => openApplicantChat(applicant)}
                    >
                      <MessageCircle className="w-4 h-4" />
                      {openingApplicantId === applicant.id ? '여는 중…' : '채팅'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 rounded-full"
                      onClick={() => openStatusChangeDialog(applicant)}
                    >
                      상태 변경
                    </Button>
                  </div>
                </div>
              ))}

              {filteredApplicants.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Users className="w-10 h-10 mx-auto mb-3 opacity-50" />
                  <p className="text-sm">해당 조건의 지원자가 없습니다.</p>
                </div>
              ) : null}
            </div>
          </div>

          <DrawerFooter>
            <DrawerClose asChild>
              <Button className="rounded-xl">닫기</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </OwnerLayout>
  );
}
