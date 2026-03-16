import { useEffect, useMemo, useState } from "react";
import { Bell } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  AttendanceRequestList,
  type AttendanceChangeRequest,
} from "@/components/attendance/AttendanceRequestList";

export function AttendanceRequestFab({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"pending" | "done">("pending");
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [requests, setRequests] = useState<AttendanceChangeRequest[]>([]);
  const [emptyToastShown, setEmptyToastShown] = useState(false);
  const [workerNameById, setWorkerNameById] = useState<Record<string, string>>(
    {}
  );

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === "pending").length,
    [requests]
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === "pending"),
    [requests]
  );
  const doneRequests = useMemo(
    () => requests.filter((r) => r.status !== "pending"),
    [requests]
  );

  useEffect(() => {
    let cancelled = false;
    async function fetchBusinessId() {
      if (!user) return;
      const { data, error } = await supabase
        .from("businesses")
        .select("id")
        .eq("owner_id", user.id)
        .limit(1)
        .maybeSingle();

      if (!cancelled) {
        if (error) {
          console.error(error);
          setBusinessId(null);
        } else {
          setBusinessId(data?.id ?? null);
        }
      }
    }
    fetchBusinessId();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const fetchRequests = async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("attendance_change_requests")
        .select(
          "id,business_id,worker_id,to_worker_id,work_date,type,from_start,from_end,to_start,to_end,status,created_at,decided_at,decided_by"
        )
        .eq("business_id", businessId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const next = (data as AttendanceChangeRequest[]) ?? [];
      setRequests(next);

      // Fetch worker names (display_name/real_name) for request list
      const profileIds = Array.from(
        new Set(
          next
            .flatMap((r) => [r.worker_id, (r as any).to_worker_id])
            .filter(Boolean) as string[]
        )
      );

      if (profileIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("user_id,display_name,real_name")
          .in("user_id", profileIds);
        if (profilesError) throw profilesError;

        const nameMap: Record<string, string> = {};
        for (const p of profiles ?? []) {
          const name =
            (p.display_name && p.display_name.trim()) ||
            (p.real_name && p.real_name.trim()) ||
            "알바생";
          nameMap[p.user_id] = name;
        }
        setWorkerNameById(nameMap);
      } else {
        setWorkerNameById({});
      }

      if (!emptyToastShown && next.length === 0) {
        toast({
          title: "알림",
          description: "들어온 근무자 요청이 없어요.",
        });
        setEmptyToastShown(true);
      }
    } catch (e) {
      toast({
        variant: "destructive",
        title: "요청 목록을 불러오지 못했어요",
        description: (e as Error).message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    // sheet reopened => allow empty toast again
    setEmptyToastShown(false);
    fetchRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, businessId]);

  const decide = async (requestId: string, decision: "approved" | "rejected") => {
    setDecidingId(requestId);
    try {
      const req = requests.find((r) => r.id === requestId);
      const args: any = {
        _request_id: requestId,
        _decision: decision,
      };
      // CHANGE(직원 변경) 요청은 to_worker_id를 함께 넘겨 확실히 처리
      if (req?.type === "change" && (req as any).to_worker_id) {
        args._to_worker_id = (req as any).to_worker_id;
      }

      const { error } = await supabase.rpc("owner_decide_attendance_request", args);
      if (error) throw error;

      // refresh list
      await fetchRequests();

      // refresh calendar data
      await queryClient.invalidateQueries({ queryKey: ["attendance"], exact: false });

      toast({
        title: decision === "approved" ? "확정 완료" : "철회 완료",
        description:
          decision === "approved" ? "근태에 반영했어요." : "요청을 철회 처리했어요.",
      });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "처리에 실패했어요",
        description: (e as Error).message,
      });
    } finally {
      setDecidingId(null);
    }
  };

  const setDoneStatus = async (
    requestId: string,
    next: "approved" | "rejected"
  ) => {
    setDecidingId(requestId);
    try {
      const { error } = await supabase.rpc("owner_set_attendance_request_status", {
        _request_id: requestId,
        _next: next,
      });
      if (error) throw error;

      await fetchRequests();
      await queryClient.invalidateQueries({ queryKey: ["attendance"], exact: false });

      toast({
        title: next === "approved" ? "확정완료" : "철회완료",
        description:
          next === "approved"
            ? "근태를 다시 반영했어요."
            : "근태 반영을 되돌렸어요.",
      });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "상태 변경에 실패했어요",
        description: (e as Error).message,
      });
    } finally {
      setDecidingId(null);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <div className={cn("fixed bottom-24 right-4 z-50", className)}>
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "h-12 w-12 rounded-full p-0",
            "bg-primary text-primary-foreground",
            "shadow-lg"
          )}
          aria-label="요청 열기"
        >
          <div className="relative">
            <Bell className="h-5 w-5" />
            {pendingCount > 0 ? (
              <span
                className={cn(
                  "absolute -top-1 -left-1",
                  "w-2.5 h-2.5",
                  "rounded-full",
                  "bg-destructive",
                  "flex items-center justify-center"
                )}
              >
                {/* dot only */}
              </span>
            ) : null}
          </div>
        </Button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl">
          <SheetHeader className="px-1">
            <div className="flex items-center justify-between gap-3">
              <SheetTitle className="font-display">요청 목록</SheetTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={fetchRequests}
                disabled={loading || !businessId}
                className="rounded-xl"
              >
                새로고침
              </Button>
            </div>
          </SheetHeader>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "pending" | "done")}
            className="mt-3"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="pending">대기</TabsTrigger>
              <TabsTrigger value="done">완료</TabsTrigger>
            </TabsList>

            <TabsContent value="pending" className="mt-4 space-y-3">
              {!businessId ? (
                <p className="text-sm text-muted-foreground">사업장을 불러오지 못했어요.</p>
              ) : loading ? (
                <p className="text-sm text-muted-foreground">불러오는 중…</p>
              ) : (
                <div className="max-h-[360px] overflow-y-auto overscroll-contain pr-1">
                  <AttendanceRequestList
                    kind="pending"
                    items={pendingRequests}
                    workerNameById={workerNameById}
                    decidingId={decidingId}
                    onApprove={(id) => decide(id, "approved")}
                    onReject={(id) => decide(id, "rejected")}
                  />
                </div>
              )}
            </TabsContent>

            <TabsContent value="done" className="mt-4 space-y-3">
              {!businessId ? (
                <p className="text-sm text-muted-foreground">사업장을 불러오지 못했어요.</p>
              ) : loading ? (
                <p className="text-sm text-muted-foreground">불러오는 중…</p>
              ) : (
                <div className="max-h-[360px] overflow-y-auto overscroll-contain pr-1">
                  <AttendanceRequestList
                    kind="done"
                    items={doneRequests}
                    workerNameById={workerNameById}
                    decidingId={decidingId}
                    onSetStatus={(id, next) => setDoneStatus(id, next)}
                  />
                </div>
              )}
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
    </>
  );
}
