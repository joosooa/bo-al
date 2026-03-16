-- Chat: threads + messages (owner/worker + demo applicant support)

-- 0) updated_at trigger helper (idempotent)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- 1) chat_threads
CREATE TABLE IF NOT EXISTS public.chat_threads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL,
  kind TEXT NOT NULL, -- 'employee' | 'applicant'
  worker_id UUID NULL, -- present when kind='employee'
  display_name TEXT NOT NULL,
  role_label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chat_threads_kind_check CHECK (kind IN ('employee','applicant'))
);

CREATE INDEX IF NOT EXISTS idx_chat_threads_business ON public.chat_threads (business_id);
CREATE INDEX IF NOT EXISTS idx_chat_threads_worker ON public.chat_threads (worker_id);

-- Ensure one employee thread per business+worker
CREATE UNIQUE INDEX IF NOT EXISTS ux_chat_threads_business_worker
ON public.chat_threads (business_id, worker_id)
WHERE worker_id IS NOT NULL;

DROP TRIGGER IF EXISTS update_chat_threads_updated_at ON public.chat_threads;
CREATE TRIGGER update_chat_threads_updated_at
BEFORE UPDATE ON public.chat_threads
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- 2) chat_messages
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL,
  thread_id UUID NOT NULL REFERENCES public.chat_threads(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL, -- 'OWNER' | 'WORKER' | 'APPLICANT'
  sender_user_id UUID NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chat_messages_sender_role_check CHECK (sender_role IN ('OWNER','WORKER','APPLICANT'))
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_created ON public.chat_messages (thread_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_business_created ON public.chat_messages (business_id, created_at);

-- 3) RLS
ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Threads: owners can manage within their businesses
DROP POLICY IF EXISTS "Owners can view chat threads for their businesses" ON public.chat_threads;
CREATE POLICY "Owners can view chat threads for their businesses"
ON public.chat_threads
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = chat_threads.business_id
      AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can create chat threads for their businesses" ON public.chat_threads;
CREATE POLICY "Owners can create chat threads for their businesses"
ON public.chat_threads
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = chat_threads.business_id
      AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can update chat threads for their businesses" ON public.chat_threads;
CREATE POLICY "Owners can update chat threads for their businesses"
ON public.chat_threads
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = chat_threads.business_id
      AND b.owner_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = chat_threads.business_id
      AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can delete chat threads for their businesses" ON public.chat_threads;
CREATE POLICY "Owners can delete chat threads for their businesses"
ON public.chat_threads
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = chat_threads.business_id
      AND b.owner_id = auth.uid()
  )
);

-- Threads: workers can view their own employee thread
DROP POLICY IF EXISTS "Workers can view their own employee chat thread" ON public.chat_threads;
CREATE POLICY "Workers can view their own employee chat thread"
ON public.chat_threads
FOR SELECT
USING (worker_id = auth.uid());

-- Messages: owners can view/insert within their businesses
DROP POLICY IF EXISTS "Owners can view chat messages for their businesses" ON public.chat_messages;
CREATE POLICY "Owners can view chat messages for their businesses"
ON public.chat_messages
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = chat_messages.business_id
      AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can send chat messages for their businesses" ON public.chat_messages;
CREATE POLICY "Owners can send chat messages for their businesses"
ON public.chat_messages
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = chat_messages.business_id
      AND b.owner_id = auth.uid()
  )
);

-- Messages: workers can view/insert in their own employee threads
DROP POLICY IF EXISTS "Workers can view their own chat messages" ON public.chat_messages;
CREATE POLICY "Workers can view their own chat messages"
ON public.chat_messages
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.chat_threads t
    WHERE t.id = chat_messages.thread_id
      AND t.worker_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Workers can send messages in their own chat thread" ON public.chat_messages;
CREATE POLICY "Workers can send messages in their own chat thread"
ON public.chat_messages
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.chat_threads t
    WHERE t.id = chat_messages.thread_id
      AND t.worker_id = auth.uid()
      AND chat_messages.sender_role = 'WORKER'
      AND chat_messages.sender_user_id = auth.uid()
  )
);

-- 4) Enable realtime on chat_messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;

-- 5) Payroll: enforce minimum wage for calculations
-- Override hourly_wage to 10,320 regardless of contract values.
CREATE OR REPLACE FUNCTION public.get_payroll_month_summary(_business_id uuid, _month date)
 RETURNS TABLE(worker_id uuid, display_name text, role_label text, work_hours numeric, hourly_wage integer, base_pay integer, holiday_pay integer, total_pay integer, bank_name text, account_number_masked text, status text, review_required boolean, incomplete_log_days integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
WITH params AS (
  SELECT
    _business_id AS business_id,
    date_trunc('month', _month)::date AS month_start,
    (date_trunc('month', _month) + interval '1 month')::date AS month_end,
    10320::int AS min_wage
),
workers AS (
  SELECT bm.worker_id
  FROM business_members bm
  JOIN params p ON p.business_id = bm.business_id
),
profiles AS (
  SELECT p.user_id AS worker_id,
         COALESCE(NULLIF(p.display_name,''), '직원') AS display_name
  FROM public.profiles p
  JOIN workers w ON w.worker_id = p.user_id
),
contracts AS (
  SELECT c.worker_id,
         (SELECT min_wage FROM params)::int AS hourly_wage
  FROM public.employment_contracts c
  JOIN params p ON p.business_id = c.business_id
  JOIN workers w ON w.worker_id = c.worker_id
),
accounts AS (
  SELECT a.worker_id, a.bank_name, a.account_number_masked
  FROM public.worker_payment_accounts a
  JOIN params p ON p.business_id = a.business_id
  JOIN workers w ON w.worker_id = a.worker_id
),
logs AS (
  SELECT l.worker_id,
         l.work_date,
         l.clock_in_time,
         l.clock_out_time
  FROM public.attendance_time_logs l
  JOIN params p ON p.business_id = l.business_id
  WHERE l.work_date >= (SELECT month_start FROM params)
    AND l.work_date <  (SELECT month_end FROM params)
),
log_hours AS (
  SELECT
    worker_id,
    work_date,
    CASE
      WHEN clock_in_time IS NULL OR clock_out_time IS NULL THEN NULL
      ELSE
        -- net hours = (out-in) - break; then floor to 0.5h
        (
          floor(
            (
              GREATEST(
                0,
                (
                  (extract(epoch FROM clock_out_time::time) - extract(epoch FROM clock_in_time::time)) / 3600.0
                )
                - CASE
                    WHEN ((extract(epoch FROM clock_out_time::time) - extract(epoch FROM clock_in_time::time)) / 3600.0) >= 8 THEN 1
                    WHEN ((extract(epoch FROM clock_out_time::time) - extract(epoch FROM clock_in_time::time)) / 3600.0) >= 4 THEN 0.5
                    ELSE 0
                  END
              )
            ) * 2
          ) / 2
        )
    END AS net_hours
  FROM logs
),
work_summary AS (
  SELECT
    worker_id,
    COALESCE(SUM(net_hours), 0)::numeric AS work_hours,
    SUM(CASE WHEN net_hours IS NULL THEN 1 ELSE 0 END)::int AS incomplete_log_days
  FROM log_hours
  GROUP BY worker_id
),
confirmed AS (
  SELECT pc.worker_id
  FROM public.payroll_confirmations pc
  JOIN params p ON p.business_id = pc.business_id
  WHERE pc.month = (SELECT month_start FROM params)
),
joined AS (
  SELECT
    w.worker_id,
    pr.display_name,
    '파트타이머'::text AS role_label,
    COALESCE(ws.work_hours, 0) AS work_hours,
    COALESCE(c.hourly_wage, (SELECT min_wage FROM params)) AS hourly_wage,
    COALESCE(a.bank_name, '-') AS bank_name,
    COALESCE(a.account_number_masked, '-') AS account_number_masked,
    COALESCE(ws.incomplete_log_days, 0) AS incomplete_log_days,
    (COALESCE(ws.incomplete_log_days, 0) > 0) AS review_required,
    CASE WHEN cf.worker_id IS NULL THEN 'pending' ELSE 'confirmed' END AS status
  FROM workers w
  LEFT JOIN profiles pr ON pr.worker_id = w.worker_id
  LEFT JOIN work_summary ws ON ws.worker_id = w.worker_id
  LEFT JOIN contracts c ON c.worker_id = w.worker_id
  LEFT JOIN accounts a ON a.worker_id = w.worker_id
  LEFT JOIN confirmed cf ON cf.worker_id = w.worker_id
)
SELECT
  worker_id,
  display_name,
  role_label,
  work_hours,
  hourly_wage,
  (work_hours * hourly_wage)::int AS base_pay,
  0::int AS holiday_pay,
  (work_hours * hourly_wage)::int AS total_pay,
  bank_name,
  account_number_masked,
  status,
  review_required,
  incomplete_log_days
FROM joined
ORDER BY display_name;
$function$;
