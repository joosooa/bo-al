// Edge function: Create demo worker account (최영철)
// @ts-nocheck
// Email: demo+choi@boal.local, Password: demo1234!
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

function serializeError(e: unknown) {
  if (e instanceof Error) {
    return { name: e.name, message: e.message, stack: e.stack };
  }
  if (typeof e === "object" && e !== null) {
    try {
      return JSON.parse(JSON.stringify(e));
    } catch {
      return { message: String(e) };
    }
  }
  return { message: String(e) };
}

serve(async (req) => {
  try {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!url || !serviceKey) return json({ error: "Missing backend env" }, 500);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    // Demo worker config
    const DEMO_EMAIL = "demo+choi@boal.local";
    const DEMO_PASSWORD = "demo1234!";
    const DEMO_NAME = "최영철";
    const DEMO_PHONE = "010-1234-5678";
    const DEMO_BANK = "하나은행";
    const DEMO_ACC2 = "34";
    const DEMO_WAGE = 10320;

    // 1. Create or find the demo worker auth user
    let userId: string;
    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });

    if (authErr) {
      // Might already exist
      const { data: existingUsers } = await admin.auth.admin.listUsers();
      const found = existingUsers?.users?.find((u) => u.email === DEMO_EMAIL);
      if (!found) {
        console.error("Failed to create demo worker:", authErr);
        return json({ error: serializeError(authErr) }, 500);
      }
      userId = found.id;
      console.log("Demo worker already exists:", userId);
    } else {
      userId = authData.user.id;
      console.log("Created demo worker:", userId);
    }

    // 2. Create user_roles entry (WORKER)
    await admin.from("user_roles").upsert(
      { user_id: userId, role: "WORKER" },
      { onConflict: "user_id,role" }
    );

    // 3. Create/update profile
    await admin.from("profiles").upsert(
      {
        user_id: userId,
        display_name: DEMO_NAME,
        phone: DEMO_PHONE,
        onboarding_completed: true,
      },
      { onConflict: "user_id" }
    );

    // 4. Find a demo business to connect (owner's business or any existing demo business)
    // Look for "데모 카페 보알" first
    const { data: demoBiz } = await admin
      .from("businesses")
      .select("id, owner_id")
      .eq("name", "데모 카페 보알")
      .limit(1)
      .maybeSingle();

    if (demoBiz) {
      const businessId = demoBiz.id;

      // 5. Add to business_members
      await admin.from("business_members").upsert(
        { business_id: businessId, worker_id: userId },
        { onConflict: "business_id,worker_id" }
      );

      // 6. Create employment contract
      await admin.from("employment_contracts").upsert(
        {
          business_id: businessId,
          worker_id: userId,
          hourly_wage: DEMO_WAGE,
          start_date: "2025-09-01",
        },
        { onConflict: "business_id,worker_id" }
      );

      // 7. Create payment account
      await admin.from("worker_payment_accounts").upsert(
        {
          business_id: businessId,
          worker_id: userId,
          bank_name: DEMO_BANK,
          account_number_masked: `123-****-****-${DEMO_ACC2}`,
        },
        { onConflict: "business_id,worker_id" }
      );

      // 8. Create chat thread for this worker
      await admin.from("chat_threads").upsert(
        {
          business_id: businessId,
          worker_id: userId,
          kind: "employee",
          display_name: DEMO_NAME,
          role_label: "파트타이머",
        },
        { onConflict: "business_id,worker_id" }
      );

      return json({
        ok: true,
        message: `데모 직원 계정 생성 완료!`,
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
        user_id: userId,
        business_id: businessId,
        connected: true,
      });
    }

    // No demo business found, just create the account without business connection
    return json({
      ok: true,
      message: `데모 직원 계정 생성 완료! (사업장 연결 없음)`,
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      user_id: userId,
      connected: false,
    });
  } catch (e) {
    console.error("create-demo-worker-account error:", e);
    return json({ error: serializeError(e) }, 500);
  }
});
