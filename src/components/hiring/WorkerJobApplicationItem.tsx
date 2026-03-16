import { Badge } from "@/components/ui/badge";

export type JobApplicationStatus = "support" | "chat" | "interview" | "accept" | "reject";

const statusLabel: Record<JobApplicationStatus, string> = {
  support: "지원됨",
  chat: "채팅중",
  interview: "면접",
  accept: "합격",
  reject: "불합격",
};

function statusVariant(status: JobApplicationStatus): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "accept":
      return "default";
    case "reject":
      return "destructive";
    case "interview":
      return "outline";
    case "chat":
    case "support":
    default:
      return "secondary";
  }
}

export function WorkerJobApplicationItem({
  title,
  storeName,
  addressShort,
  status,
  createdAtLabel,
  onOpenDetail,
}: {
  title: string;
  storeName: string;
  addressShort: string;
  status: JobApplicationStatus;
  createdAtLabel?: string;
  onOpenDetail?: () => void;
}) {
  return (
    <div
      role={onOpenDetail ? "button" : undefined}
      tabIndex={onOpenDetail ? 0 : undefined}
      onClick={onOpenDetail}
      onKeyDown={(e) => {
        if (!onOpenDetail) return;
        if (e.key === "Enter" || e.key === " ") onOpenDetail();
      }}
      className="p-4 bg-card rounded-xl border border-border soft-shadow"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {storeName} · {addressShort}
          </p>
          <h3 className="mt-1 font-bold truncate">{title}</h3>
          {createdAtLabel ? <p className="mt-1 text-xs text-muted-foreground">{createdAtLabel}</p> : null}
        </div>
        <Badge variant={statusVariant(status)}>{statusLabel[status]}</Badge>
      </div>
    </div>
  );
}
