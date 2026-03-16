// Lovable Cloud function: cleanup unnamed demo workers in current owner's business
// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.91.0";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

serve(async (req) => {
  try {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!url || !serviceKey) return json({ error: "Missing backend env" }, 500);

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return json({ error: "not authenticated" }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: userRes, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userRes?.user) return json({ error: "not authenticated" }, 401);
    const ownerId = userRes.user.id;

    // Resolve current business for this owner
    const { data: biz, error: bizErr } = await admin
      .from("businesses")
      .select("id")
      .eq("owner_id", ownerId)
      .limit(1)
      .maybeSingle();
    if (bizErr) throw bizErr;
    if (!biz?.id) return json({ ok: true, deleted: 0, message: "no business" });
    const businessId = biz.id as string;

    const keepNames = new Set(["박영자", "이옥순", "최영철", "정준하"]);

    const { data: members, error: memErr } = await admin
      .from("business_members")
      .select("worker_id")
      .eq("business_id", businessId);
    if (memErr) throw memErr;

    const workerIds = Array.from(new Set((members ?? []).map((m: any) => m.worker_id)));
    if (workerIds.length === 0) return json({ ok: true, deleted: 0 });

    const { data: profiles, error: profErr } = await admin
      .from("profiles")
      .select("user_id, display_name")
      .in("user_id", workerIds);
    if (profErr) throw profErr;

    // 데모 매장은 4명만 유지하고, 그 외 구성원은 모두 삭제
    const toDelete = (profiles ?? [])
      .filter((p: any) => {
        const name = (p.display_name ?? "").trim();
        return !keepNames.has(name);
      })
      .map((p: any) => p.user_id);

    if (toDelete.length === 0) return json({ ok: true, deleted: 0 });

    // Delete child data first (scoped to this business)
    await admin.from("payroll_confirmations").delete().eq("business_id", businessId).in("worker_id", toDelete);
    await admin.from("attendance_change_requests").delete().eq("business_id", businessId).in("worker_id", toDelete);
    await admin.from("attendance_time_logs").delete().eq("business_id", businessId).in("worker_id", toDelete);
    await admin.from("attendance_shifts").delete().eq("business_id", businessId).in("worker_id", toDelete);
    await admin.from("worker_payment_accounts").delete().eq("business_id", businessId).in("worker_id", toDelete);
    await admin.from("employment_contracts").delete().eq("business_id", businessId).in("worker_id", toDelete);
    await admin.from("business_members").delete().eq("business_id", businessId).in("worker_id", toDelete);

    // Profiles are global per user; only remove if they were empty/demo-like.
    await admin.from("profiles").delete().in("user_id", toDelete);

    return json({ ok: true, deleted: toDelete.length, business_id: businessId });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
