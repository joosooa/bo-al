// Lovable Cloud function: seed demo payroll data (4 workers, ~6 months shifts)
// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.91.0";

type SeedResponse = { business_id: string; workers: Array<{ id: string; name: string }> };

// Browser 호출을 위해 CORS 허용 (Lovable preview/published 모두)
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

function toTime(h: number, m = 0) {
  const hh = String(h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${hh}:${mm}:00`;
}

function addMinutes(time: string, deltaMin: number) {
  const [hh, mm] = String(time).slice(0, 5).split(":").map(Number);
  let total = hh * 60 + mm + deltaMin;
  if (total < 0) total = 0;
  if (total > 23 * 60 + 59) total = 23 * 60 + 59;
  const h2 = String(Math.floor(total / 60)).padStart(2, "0");
  const m2 = String(total % 60).padStart(2, "0");
  return `${h2}:${m2}:00`;
}

serve(async (req) => {
  try {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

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

    // Get or create a demo business for this owner
    const { data: existingBiz } = await admin
      .from("businesses")
      .select("id")
      .eq("owner_id", ownerId)
      .limit(1)
      .maybeSingle();

    let businessId = existingBiz?.id as string | undefined;
    if (!businessId) {
      const { data: biz, error: bizErr } = await admin
        .from("businesses")
        .insert({
          owner_id: ownerId,
          name: "데모 카페 보알",
          business_type: "카페",
          address: "서울시 어딘가",
        })
        .select("id")
        .single();
      if (bizErr) throw bizErr;
      businessId = biz.id;
    }

    const workers = [
      // 최저시급(2026 기준): 10,320원
      { email: "worker1@demo.boal.app", name: "정준하", wage: 10320, bank: "국민은행", acc2: "45" },
      { email: "worker2@demo.boal.app", name: "이옥순", wage: 10320, bank: "신한은행", acc2: "89" },
      { email: "worker3@demo.boal.app", name: "박영자", wage: 10320, bank: "우리은행", acc2: "12" },
      { email: "worker4@demo.boal.app", name: "최영철", wage: 10320, bank: "하나은행", acc2: "34" },
    ];

    // Create auth users first, then profiles
    const workerIds: string[] = [];
    for (const w of workers) {
      const password = 'demo1234!';
      
      // Try to create auth user (ignore if exists)
      const { data: authData, error: authErr } = await admin.auth.admin.createUser({
        email: w.email,
        password,
        email_confirm: true,
      });
      
      let userId: string;
      if (authErr) {
        // User might already exist, try to get it
        const { data: existingUser } = await admin.auth.admin.listUsers();
        const found = existingUser?.users?.find(u => u.email === w.email);
        if (!found) {
          console.error(`Failed to create/find user ${w.email}:`, authErr);
          continue;
        }
        userId = found.id;
      } else {
        userId = authData.user.id;
      }
      
      workerIds.push(userId);
      
      // Create/update profile
      await admin.from("profiles").upsert({
        user_id: userId,
        display_name: w.name,
        onboarding_completed: true,
      }, { onConflict: "user_id" });
    }
    
    if (workerIds.length !== workers.length) {
      throw new Error('Failed to create all workers');
    }

    // Ensure memberships
    await admin.from("business_members").upsert(
      workerIds.map((wId) => ({ business_id: businessId, worker_id: wId })),
      { onConflict: "business_id,worker_id" }
    );

    // Contracts & accounts
    await admin.from("employment_contracts").upsert(
      workerIds.map((wId, idx) => ({ business_id: businessId, worker_id: wId, hourly_wage: workers[idx].wage })),
      { onConflict: "business_id,worker_id" }
    );

    await admin.from("worker_payment_accounts").upsert(
      workerIds.map((wId, idx) => ({
        business_id: businessId,
        worker_id: wId,
        bank_name: workers[idx].bank,
        account_number_masked: maskAccount(workers[idx].acc2),
      })),
      { onConflict: "business_id,worker_id" }
    );

    // Create ~6 months shifts
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth() - 5, 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    const shifts: Array<any> = [];
    for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
      const day = d.getDay();
      // 운영 패턴: 평일/주말 다름
      for (const [idx, wId] of workerIds.entries()) {
        const rng = (d.getDate() + (idx + 1) * 7) % 10;

        // 주 3~5회 정도 근무
        const shouldWork = day === 0
          ? rng < 2
          : day === 6
            ? rng < 5
            : rng < 4;
        if (!shouldWork) continue;

        const workDate = d.toISOString().slice(0, 10);
        const startHour = day === 6 || day === 0 ? 12 : 10;
        const duration = day === 6 || day === 0 ? 6 : 5;
        // 약간의 변동
        const delta = (rng % 3) - 1; // -1,0,1
        const sH = startHour + Math.max(-1, Math.min(1, delta));
        const eH = sH + duration + (rng % 2);

        shifts.push({
          business_id: businessId,
          worker_id: wId,
          work_date: workDate,
          start_time: toTime(sH),
          end_time: toTime(eH),
        });
      }
    }

    // Avoid duplicates: delete existing demo window shifts then insert
    await admin
      .from("attendance_shifts")
      .delete()
      .eq("business_id", businessId)
      .gte("work_date", start.toISOString().slice(0, 10))
      .lt("work_date", end.toISOString().slice(0, 10));

    if (shifts.length) {
      const { error: shiftErr } = await admin.from("attendance_shifts").insert(shifts);
      if (shiftErr) throw shiftErr;
    }

    // =============================
    // Seed demo clock-in/out logs
    // - Past dates: mix of complete / missing checkout / absent / late
    // - Future dates: no logs => UI will show "미출근"
    // =============================
    const todayISO = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = tomorrow.toISOString().slice(0, 10);

    // clear existing logs for this demo window
    await admin
      .from("attendance_time_logs")
      .delete()
      .eq("business_id", businessId)
      .gte("work_date", start.toISOString().slice(0, 10))
      .lt("work_date", end.toISOString().slice(0, 10));

    // load shifts in the window up to today (future shifts remain without logs)
    const { data: seededShifts, error: seededShiftErr } = await admin
      .from("attendance_shifts")
      .select("business_id, worker_id, work_date, start_time, end_time")
      .eq("business_id", businessId)
      .gte("work_date", start.toISOString().slice(0, 10))
      .lt("work_date", tomorrowISO);
    if (seededShiftErr) throw seededShiftErr;

    const logs: Array<any> = [];
    for (const s of seededShifts ?? []) {
      const workDate = String(s.work_date);
      const startTime = String(s.start_time); // HH:MM:SS
      const endTime = String(s.end_time);

      // deterministic-ish RNG
      const dd = Number(workDate.slice(8, 10));
      const mm = Number(workDate.slice(5, 7));
      const seed = (dd * 17 + mm * 31 + (s.worker_id as string).charCodeAt(0)) % 100;

      // 0~64: complete, 65~79: missing checkout, 80~89: absent(no record), 90~99: late complete
      if (seed >= 80 && seed <= 89) continue;

      const baseInDelta = (seed % 5) - 2; // -2..+2
      const clockIn = seed >= 90 ? addMinutes(startTime, (seed % 15) + 2) : addMinutes(startTime, baseInDelta);
      const clockOut = addMinutes(endTime, (seed % 7) - 3); // -3..+3

      logs.push({
        business_id: businessId,
        worker_id: s.worker_id,
        work_date: workDate,
        clock_in_time: clockIn,
        clock_out_time: seed >= 65 && seed <= 79 ? null : clockOut,
      });
    }

    if (logs.length) {
      const { error: logErr } = await admin.from("attendance_time_logs").insert(logs);
      if (logErr) throw logErr;
    }

    if (!businessId) throw new Error("failed to resolve business id");

    const res: SeedResponse = {
      business_id: businessId,
      workers: workerIds.map((wId, idx) => ({ id: wId, name: workers[idx].name })),
    };
    return json(res);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
