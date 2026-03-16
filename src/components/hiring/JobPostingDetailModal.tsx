import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type JobPostingDetail = {
  id: string;
  title: string;
  applicantCount: number;
  storeName: string;
  addressShort: string;
  hourlyWage: number;
  timeRange: string;
  weekdaysLabel: string;
  description: string;
  tags: string[];
  imageUrl?: string | null;
};

export function JobPostingDetailModal({
  posting,
  open,
  onOpenChange,
}: {
  posting: JobPostingDetail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!posting) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[100vw] h-[100dvh] max-w-none rounded-none bg-card border-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
          <DialogTitle className="text-base font-bold">공고 상세</DialogTitle>
          <DialogDescription className="sr-only">내 공고의 상세 정보를 확인합니다.</DialogDescription>
          <p className="text-xs text-muted-foreground">{posting.storeName}</p>
        </DialogHeader>

        <div className="px-5 py-4 overflow-auto h-[calc(100dvh-76px)]">
          {posting.imageUrl ? (
            <section className="mb-4 overflow-hidden rounded-2xl border border-border soft-shadow">
              <img
                src={posting.imageUrl}
                alt={`${posting.storeName} 공고 이미지`}
                className="h-48 w-full object-cover"
                loading="lazy"
              />
            </section>
          ) : null}

          <section className="bg-card rounded-2xl p-4 border border-border soft-shadow">
            <p className="text-xs text-muted-foreground">{posting.addressShort}</p>
            <h2 className="mt-1 text-base font-bold">{posting.title}</h2>

            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-muted/40 p-3">
                <p className="text-[11px] text-muted-foreground">시급</p>
                <p className="font-bold">{posting.hourlyWage.toLocaleString()}원</p>
              </div>
              <div className="rounded-xl bg-muted/40 p-3">
                <p className="text-[11px] text-muted-foreground">근무시간</p>
                <p className="font-bold">{posting.timeRange}</p>
              </div>
              <div className="rounded-xl bg-muted/40 p-3 col-span-2">
                <p className="text-[11px] text-muted-foreground">요일</p>
                <p className="font-bold">{posting.weekdaysLabel}</p>
              </div>
            </div>

            {posting.tags.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {posting.tags.map((tag) => (
                  <span key={tag} className="px-2 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          <section className="mt-4 bg-card rounded-2xl p-4 border border-border soft-shadow">
            <h3 className="text-sm font-bold">상세 내용</h3>
            <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line">{posting.description}</p>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
