import { useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { PenLine, Trash2, X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type NoticeRow = {
  id: string;
  title: string;
  content: string;
  created_at: string;
  created_by: string;
};

function FullscreenDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="w-[100vw] h-[100dvh] max-w-none rounded-none bg-card border-0 p-0 overflow-hidden"
      >
        <DialogHeader className="relative px-5 border-b border-border h-14 flex items-center justify-center">
          <DialogTitle className="text-base font-bold text-center">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              "rounded-xl absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9",
              "text-foreground hover:text-foreground",
              "hover:bg-transparent",
            )}
            onClick={() => onOpenChange(false)}
            aria-label="닫기"
          >
            <X className="w-5 h-5 mb-1" />
          </Button>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function CompactDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className={cn(
          // centered small modal
          "w-[92vw] max-w-md rounded-2xl bg-card border border-border p-0 overflow-hidden",
        )}
      >
        <DialogHeader className="relative px-5 border-b border-border h-14 flex items-center justify-center">
          <DialogTitle className="text-base font-bold text-center">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              "rounded-xl absolute right-3 top-2 translate-y-0 h-9 w-9",
              "text-foreground hover:text-foreground",
              "hover:bg-transparent",
            )}
            onClick={() => onOpenChange(false)}
            aria-label="닫기"
          >
            <X className="w-5 h-5 mb-1" />
          </Button>
        </DialogHeader>

        <div className="px-5 py-4 max-h-[70dvh] overflow-auto">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export function OwnerNoticeBoardModal({
  businessId,
  open,
  onOpenChange,
}: {
  businessId: string | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  useAuth();
  const { toast } = useToast();

  const [composeOpen, setComposeOpen] = useState(false);
  const [detail, setDetail] = useState<NoticeRow | null>(null);

  const { data: notices = [], isLoading, error } = useQuery({
    queryKey: ["notices", "list", businessId],
    enabled: !!businessId && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_notices" as any)
        .select("id,title,content,created_at,created_by")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as NoticeRow[];
    },
  });

  const openDetail = (n: NoticeRow) => setDetail(n);

  const deleteNotice = async (id: string) => {
    if (!businessId) return;
    const ok = window.confirm("이 공지사항을 삭제할까요?");
    if (!ok) return;
    const { error } = await supabase
      .from("business_notices" as any)
      .delete()
      .eq("business_id", businessId)
      .eq("id", id);
    if (error) {
      toast({ variant: "destructive", title: "삭제 실패", description: error.message });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["notices"], exact: false });
    toast({ title: "삭제 완료" });
  };

  return (
    <>
      <FullscreenDialog
        open={open}
        onOpenChange={onOpenChange}
        title="가게 공지사항"
        description="가게 공지사항 게시판을 확인합니다."
      >
        <div className="px-5 pt-1 pb-4 overflow-auto h-[calc(100dvh-56px)]">
          <div className="flex items-center justify-between gap-3 mb-1">
            <p className="text-sm font-bold text-foreground ml-1.5">전체 게시판</p>

            <Button
              type="button"
              variant="ghost"
              className={cn(
                "rounded-xl px-2.5 py-1.5 text-[11px]",
                "bg-muted text-foreground",
                "hover:bg-muted",
                "hover:text-foreground",
              )}
              onClick={() => setComposeOpen(true)}
              aria-label="글쓰기"
            >
              <PenLine className="w-3.5 h-3.5 mr-1" />
              <span className="text-[11px] font-bold">글쓰기</span>
            </Button>
          </div>

          {isLoading ? <p className="text-sm text-muted-foreground">불러오는 중…</p> : null}
          {error ? <p className="text-sm text-destructive">데이터를 불러오지 못했어요.</p> : null}

          {!isLoading && !error && notices.length === 0 ? (
            <div className="p-5 text-sm text-muted-foreground rounded-2xl bg-muted/40">아직 공지사항이 없어요.</div>
          ) : null}

          <div className="mt-3 space-y-3">
            {notices.map((n) => (
              <div
                key={n.id}
                className={cn(
                  "rounded-2xl bg-card border border-border soft-shadow",
                  "px-5 py-5"
                )}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openDetail(n)}
                    className={cn(
                      "min-w-0 flex-1 text-left",
                      "flex items-center",
                      "hover:opacity-90 transition-opacity",
                    )}
                  >
                    <p className="text-[15px] font-bold leading-snug text-foreground truncate">{n.title}</p>
                    <p className="sr-only">{format(new Date(n.created_at), "MM.dd")}</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteNotice(n.id)}
                    className="shrink-0 p-2 rounded-xl hover:bg-muted transition-colors text-muted-foreground hover:text-muted-foreground"
                    aria-label="공지 삭제"
                  >
                    <Trash2 className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </FullscreenDialog>

      <OwnerNoticeComposeModal
        businessId={businessId}
        open={composeOpen}
        onOpenChange={setComposeOpen}
        onCreated={async () => {
          await queryClient.invalidateQueries({ queryKey: ["notices"], exact: false });
        }}
      />

      <OwnerNoticeDetailModal
        notice={detail}
        open={!!detail}
        onOpenChange={(v) => {
          if (!v) setDetail(null);
        }}
      />
    </>
  );
}

function OwnerNoticeComposeModal({
  businessId,
  open,
  onOpenChange,
  onCreated,
}: {
  businessId: string | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => Promise<void> | void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const canSubmit = useMemo(() => {
    return Boolean(businessId && user?.id && title.trim().length >= 1 && content.trim().length >= 1);
  }, [businessId, content, title, user?.id]);

  const createNotice = async () => {
    if (!canSubmit || !businessId || !user?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("business_notices" as any).insert({
        business_id: businessId,
        title: title.trim(),
        content: content.trim(),
        created_by: user.id,
      });
      if (error) throw error;

      setTitle("");
      setContent("");
      await onCreated();
      onOpenChange(false);

      toast({ title: "공지사항 등록 완료" });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "공지사항 등록 실패",
        description: (e as Error).message,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <CompactDialog
      open={open}
      onOpenChange={onOpenChange}
      title="공지 작성"
      description="새 공지사항을 작성합니다."
    >
      <div className="rounded-2xl bg-card border border-border soft-shadow px-5 py-5">
        <div className="space-y-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목" className="rounded-xl" />
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="내용"
            className="min-h-[200px] rounded-xl"
          />

          <Button type="button" className="w-full rounded-xl" disabled={!canSubmit || saving} onClick={createNotice}>
            {saving ? "등록 중…" : "등록"}
          </Button>
        </div>
      </div>
    </CompactDialog>
  );
}

function OwnerNoticeDetailModal({
  notice,
  open,
  onOpenChange,
}: {
  notice: NoticeRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <CompactDialog
      open={open}
      onOpenChange={onOpenChange}
      title={"공지사항"}
      description="공지사항 상세 내용을 확인합니다."
    >
      {!notice ? null : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <time className="text-xs text-muted-foreground tabular-nums">{format(new Date(notice.created_at), "MM.dd")}</time>
          </div>

          <div className="text-sm text-foreground font-semibold">제목 : {notice.title}</div>
          <div className="text-sm text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
            내용 : {notice.content}
          </div>
        </div>
      )}
    </CompactDialog>
  );
}
