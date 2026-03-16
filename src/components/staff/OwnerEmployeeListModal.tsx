import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { CalendarDays, FileText, StickyNote, WalletCards } from "lucide-react";

type MemberRow = { worker_id: string };
type ProfileRow = { user_id: string; display_name: string | null; phone: string | null };
type ContractRow = { worker_id: string; hourly_wage: number; start_date: string; end_date: string | null };
type AccountRow = { worker_id: string; bank_name: string; account_number_masked: string };
type MemoRow = { worker_id: string; memo: string };

const DEMO_STAFF_ORDER = ["최영철", "박영자", "이옥순", "정준하"] as const;
const DEMO_STAFF_SET = new Set<string>(DEMO_STAFF_ORDER);

export function OwnerEmployeeListModal({
  businessId,
  open,
  onOpenChange,
}: {
  businessId: string | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);
  const [draftMemoByWorkerId, setDraftMemoByWorkerId] = useState<Record<string, string>>({});

  const { data, isLoading, error } = useQuery({
    queryKey: ["staff", "list", businessId],
    enabled: !!businessId && open,
    queryFn: async () => {
      // Demo: make sure missing details exist (best-effort)
      try {
        await supabase.functions.invoke("ensure-demo-staff");
      } catch {
        // ignore
      }

      const { data: members, error: memErr } = await supabase
        .from("business_members")
        .select("worker_id")
        .eq("business_id", businessId);
      if (memErr) throw memErr;

      const workerIds = Array.from(new Set((members ?? []).map((m: any) => m.worker_id))) as string[];
      if (workerIds.length === 0) {
        return { members: [] as MemberRow[], profiles: [] as ProfileRow[], contracts: [] as ContractRow[], accounts: [] as AccountRow[] };
      }

      const [{ data: profiles, error: profErr }, { data: contracts, error: conErr }, { data: accounts, error: accErr }, { data: memos, error: memoErr }] = await Promise.all([
        supabase.from("profiles").select("user_id, display_name, phone").in("user_id", workerIds),
        supabase
          .from("employment_contracts")
          .select("worker_id, hourly_wage, start_date, end_date")
          .eq("business_id", businessId)
          .in("worker_id", workerIds),
        supabase
          .from("worker_payment_accounts")
          .select("worker_id, bank_name, account_number_masked")
          .eq("business_id", businessId)
          .in("worker_id", workerIds),
        supabase
          .from("employee_memos")
          .select("worker_id, memo")
          .eq("business_id", businessId)
          .in("worker_id", workerIds),
      ]);
      if (profErr) throw profErr;
      if (conErr) throw conErr;
      if (accErr) throw accErr;
      if (memoErr) throw memoErr;

      return {
        workerIds,
        profiles: (profiles ?? []) as unknown as ProfileRow[],
        contracts: (contracts ?? []) as unknown as ContractRow[],
        accounts: (accounts ?? []) as unknown as AccountRow[],
        memos: (memos ?? []) as unknown as MemoRow[],
      };
    },
  });

  const saveMemoMutation = useMutation({
    mutationFn: async (payload: { workerId: string; memo: string }) => {
      const ownerId = user?.id;
      if (!ownerId) throw new Error("not authenticated");
      if (!businessId) throw new Error("missing businessId");

      const { error } = await supabase
        .from("employee_memos")
        .upsert(
          {
            business_id: businessId,
            worker_id: payload.workerId,
            owner_id: ownerId,
            memo: payload.memo,
          },
          { onConflict: "business_id,worker_id,owner_id" },
        );
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["staff", "list", businessId] });
    },
  });

  const items = useMemo(() => {
    const workerIds = data?.workerIds ?? [];
    const pMap = new Map((data?.profiles ?? []).map((p) => [p.user_id, p] as const));
    const cMap = new Map((data?.contracts ?? []).map((c) => [c.worker_id, c] as const));
    const aMap = new Map((data?.accounts ?? []).map((a) => [a.worker_id, a] as const));
    const mMap = new Map((data?.memos ?? []).map((m) => [m.worker_id, m] as const));

    const raw = workerIds.map((id) => {
      const p = pMap.get(id);
      const c = cMap.get(id);
      const a = aMap.get(id);
      return {
        workerId: id,
        name: p?.display_name ?? "직원",
        phone: p?.phone ?? "-",
        hourlyWage: c?.hourly_wage ?? null,
        contractStart: c?.start_date ?? null,
        contractEnd: c?.end_date ?? null,
        bankName: a?.bank_name ?? "-",
        accountMasked: a?.account_number_masked ?? "-",
        memo: mMap.get(id)?.memo ?? "",
      };
    });

    const filtered = raw.filter((it) => DEMO_STAFF_SET.has(it.name));
    filtered.sort((a, b) => DEMO_STAFF_ORDER.indexOf(a.name as any) - DEMO_STAFF_ORDER.indexOf(b.name as any));
    return filtered;
  }, [data?.accounts, data?.contracts, data?.profiles, data?.workerIds]);

  const handleToggleMemo = (workerId: string, initial: string) => {
    setExpandedWorkerId((prev) => {
      const next = prev === workerId ? null : workerId;
      if (next) {
        setDraftMemoByWorkerId((m) => ({ ...m, [workerId]: m[workerId] ?? initial }));
      }
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[100vw] h-[100dvh] max-w-none rounded-none bg-card border-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
          <DialogTitle className="text-base font-bold">직원</DialogTitle>
          <DialogDescription className="sr-only">현재 매장에 등록된 직원 목록을 확인합니다.</DialogDescription>
          <p className="text-xs text-muted-foreground">현재 매장 · {items.length}명</p>
        </DialogHeader>

        <div className="px-5 py-4 overflow-auto h-[calc(100dvh-76px)]">
          {isLoading ? <p className="text-sm text-muted-foreground">불러오는 중…</p> : null}
          {error ? <p className="text-sm text-destructive">직원 정보를 불러오지 못했어요.</p> : null}

          {!isLoading && !error && items.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground rounded-xl bg-muted/40">등록된 직원이 없습니다.</div>
          ) : null}

           <div className="space-y-4">
            {items.map((it) => (
               <div key={it.workerId} className="bg-card rounded-3xl border border-border soft-shadow overflow-hidden">
                 <div className="p-4">
                   <div className="flex items-center gap-3">
                     <Avatar className="h-11 w-11">
                       <AvatarFallback className="text-xs font-semibold">
                         {it.name?.slice(0, 1) ?? "직"}
                       </AvatarFallback>
                     </Avatar>

                     <div className="min-w-0 flex-1">
                       <div className="flex items-center gap-2 min-w-0">
                         <p className="text-sm font-bold text-foreground truncate">{it.name}</p>
                         <Badge variant="secondary" className={cn("h-5 px-2 text-[11px] shrink-0 whitespace-nowrap")}>재직</Badge>
                       </div>
                       <p className="text-xs text-muted-foreground mt-0.5 truncate">주간 파트타임</p>
                     </div>

                     <Button
                       type="button"
                       variant="ghost"
                       size="sm"
                       className="h-8 px-2"
                       onClick={() => handleToggleMemo(it.workerId, it.memo)}
                     >
                       <StickyNote className="size-4" />
                       메모
                     </Button>
                   </div>
                 </div>

                 {expandedWorkerId === it.workerId ? (
                   <div className="px-4 pb-4">
                     <div className="rounded-2xl bg-muted/30 border border-border p-3">
                       <p className="text-[11px] text-muted-foreground">사장님 메모</p>
                       <Textarea
                         value={draftMemoByWorkerId[it.workerId] ?? ""}
                         onChange={(e) =>
                           setDraftMemoByWorkerId((m) => ({ ...m, [it.workerId]: e.target.value }))
                         }
                         placeholder="직원 관련 메모를 적어두세요 (예: 주말 고정, 유의사항 등)"
                         className="mt-2 min-h-[84px] rounded-xl"
                       />
                       <div className="mt-2 flex justify-end">
                         <Button
                           type="button"
                           size="sm"
                           disabled={!user || saveMemoMutation.isPending}
                           onClick={() =>
                             saveMemoMutation.mutate({
                               workerId: it.workerId,
                               memo: (draftMemoByWorkerId[it.workerId] ?? "").trim(),
                             })
                           }
                         >
                           저장
                         </Button>
                       </div>
                     </div>
                   </div>
                 ) : null}

                 <div className="px-4 pb-4">
                   <div className="h-px bg-border/60" />
                   <div className="pt-4 grid grid-cols-3 gap-3">
                      <button type="button" className="rounded-2xl bg-muted/60 border border-border py-3 soft-shadow">
                        <CalendarDays className="mx-auto size-5 text-muted-foreground" />
                       <span className="mt-2 block text-xs text-muted-foreground">근태</span>
                     </button>
                      <button type="button" className="rounded-2xl bg-muted/60 border border-border py-3 soft-shadow">
                        <FileText className="mx-auto size-5 text-muted-foreground" />
                       <span className="mt-2 block text-xs text-muted-foreground">계약서</span>
                     </button>
                      <button type="button" className="rounded-2xl bg-muted/60 border border-border py-3 soft-shadow">
                        <WalletCards className="mx-auto size-5 text-muted-foreground" />
                       <span className="mt-2 block text-xs text-muted-foreground">급여</span>
                     </button>
                   </div>
                 </div>
               </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
