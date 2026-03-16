import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type WorkerLocalPosting = {
  id: string;
  storeName: string;
  title: string;
  addressShort: string;
  distanceKm: number;
  hourlyWage: number;
  weekdaysLabel: string;
  timeRange: string;
  tags: string[];
  description: string;
  imageUrl?: string | null;
};

export function WorkerJobPostingCard({
  posting,
  isFavorited,
  isApplied,
  onOpenDetail,
  onToggleFavorite,
  onApply,
  applyLoading,
  favoriteLoading,
}: {
  posting: WorkerLocalPosting;
  isFavorited: boolean;
  isApplied: boolean;
  onOpenDetail: () => void;
  onToggleFavorite: () => void;
  onApply: () => void;
  applyLoading?: boolean;
  favoriteLoading?: boolean;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpenDetail}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onOpenDetail();
      }}
      className="p-4 bg-card rounded-xl border border-border soft-shadow cursor-pointer"
    >
      <div className="flex items-start gap-3">
        <div className="h-20 w-20 overflow-hidden rounded-xl border border-border bg-muted/30 flex-shrink-0">
          {posting.imageUrl ? (
            <img
              src={posting.imageUrl}
              alt={`${posting.storeName} 공고 이미지`}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {posting.storeName} · {posting.addressShort}
          </p>
          <h3 className="font-bold truncate">{posting.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">시급 {posting.hourlyWage.toLocaleString()}원</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{posting.weekdaysLabel} · {posting.timeRange}</p>
          <p className="mt-1 text-xs text-muted-foreground">약 {posting.distanceKm.toFixed(1)}km</p>

          {posting.tags.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {posting.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-3 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="rounded-xl"
              disabled={isApplied || applyLoading}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onApply();
              }}
            >
              {isApplied ? "지원완료" : applyLoading ? "처리중…" : "지원하기"}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-xl"
              disabled={favoriteLoading}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleFavorite();
              }}
              aria-label={isFavorited ? "찜 해제" : "찜하기"}
            >
              <Heart
                className={cn("w-4 h-4", isFavorited ? "text-primary" : "text-muted-foreground")}
                fill={isFavorited ? "currentColor" : "none"}
              />
              <span className="ml-1">찜</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
