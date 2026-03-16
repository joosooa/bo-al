// Lovable Cloud function: ensure demo staff details (phones/contracts/accounts) exist for the 4 demo workers
// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.91.0";

type EnsureResponse = {
  business_id: string;
  ensured_workers: Array<{ id: string; name: string }>;
};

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

function maskAccount(last2: string) {
  return `123-****-****-${last2}`;
}

const DEMO_WORKERS = [
  // 최저시급(2026 기준): 10,320원
  { name: "최영철", phone: "010-3232-1234", wage: 10320, bank: "하나은행", acc2: "34" },
  { name: "박영자", phone: "010-7777-1010", wage: 10320, bank: "우리은행", acc2: "12" },
  { name: "이옥순", phone: "010-2222-0909", wage: 10320, bank: "신한은행", acc2: "89" },
  { name: "정준하", phone: "010-1111-4545", wage: 10320, bank: "국민은행", acc2: "45" },
] as const;

serve(async (req) => {
  try {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    if (!url || !serviceKey) return json({ error: "Missing backend env" }, 500);

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    // Best-effort demo seeding: if unauthenticated, do nothing (avoid breaking UI flows)
    if (!token || !anonKey) {
      return json({ skipped: true, reason: "not authenticated" }, 200);
    }

    // Validate JWT using signing-keys compatible method
    const authed = createClient(url, anonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsRes, error: claimsErr } = await authed.auth.getClaims(token);
    const ownerId = claimsRes?.claims?.sub;
    if (claimsErr || !ownerId) return json({ skipped: true, reason: "not authenticated" }, 200);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    const { data: biz, error: bizErr } = await admin
      .from("businesses")
      .select("id")
      .eq("owner_id", ownerId)
      .limit(1)
      .maybeSingle();
    if (bizErr) throw bizErr;
    const businessId = biz?.id as string | undefined;
    if (!businessId) return json({ error: "business not found" }, 404);

    const { data: members, error: memErr } = await admin
      .from("business_members")
      .select("worker_id")
      .eq("business_id", businessId);
    if (memErr) throw memErr;

    const workerIds = Array.from(new Set((members ?? []).map((m: any) => m.worker_id))) as string[];
    if (workerIds.length === 0) {
      const res: EnsureResponse = { business_id: businessId, ensured_workers: [] };
      return json(res);
    }

    const { data: profiles, error: profErr } = await admin
      .from("profiles")
      .select("user_id, display_name")
      .in("user_id", workerIds);
    if (profErr) throw profErr;

    const byName = new Map<string, string>();
    (profiles ?? []).forEach((p: any) => {
      if (p?.display_name && p?.user_id) byName.set(String(p.display_name), String(p.user_id));
    });

    const ensured: Array<{ id: string; name: string }> = [];
    const profileUpserts: Array<any> = [];
    const memberUpserts: Array<any> = [];
    const contractUpserts: Array<any> = [];
    const accountUpserts: Array<any> = [];

    const contractStart = "2025-09-01";

    for (const w of DEMO_WORKERS) {
      const id = byName.get(w.name);
      if (!id) continue;

      ensured.push({ id, name: w.name });

      profileUpserts.push({
        user_id: id,
        display_name: w.name,
        phone: w.phone,
        onboarding_completed: true,
      });
      memberUpserts.push({ business_id: businessId, worker_id: id });
      contractUpserts.push({
        business_id: businessId,
        worker_id: id,
        hourly_wage: w.wage,
        start_date: contractStart,
        end_date: null,
      });
      accountUpserts.push({
        business_id: businessId,
        worker_id: id,
        bank_name: w.bank,
        account_number_masked: maskAccount(w.acc2),
      });
    }

    if (profileUpserts.length) {
      const { error } = await admin.from("profiles").upsert(profileUpserts, { onConflict: "user_id" });
      if (error) throw error;
    }
    if (memberUpserts.length) {
      const { error } = await admin
        .from("business_members")
        .upsert(memberUpserts, { onConflict: "business_id,worker_id" });
      if (error) throw error;
    }
    if (contractUpserts.length) {
      const { error } = await admin
        .from("employment_contracts")
        .upsert(contractUpserts, { onConflict: "business_id,worker_id" });
      if (error) throw error;
    }
    if (accountUpserts.length) {
      const { error } = await admin
        .from("worker_payment_accounts")
        .upsert(accountUpserts, { onConflict: "business_id,worker_id" });
      if (error) throw error;
    }

    const res: EnsureResponse = { business_id: businessId, ensured_workers: ensured };
    return json(res);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
