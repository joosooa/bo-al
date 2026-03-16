-- Fix ambiguous column references and make payroll aggregation robust

-- Ensure unique confirmation per (business, worker, month)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'payroll_confirmations_unique_month'
  ) THEN
    ALTER TABLE public.payroll_confirmations
      ADD CONSTRAINT payroll_confirmations_unique_month
      UNIQUE (business_id, worker_id, month);
  END IF;
END $$;

-- Recreate month summary RPC as a SQL function to avoid PL/pgSQL ambiguity
CREATE OR REPLACE FUNCTION public.get_payroll_month_summary(
  _business_id uuid,
  _month date
)
RETURNS TABLE (
  worker_id uuid,
  display_name text,
  role_label text,
  work_hours numeric,
  hourly_wage integer,
  base_pay integer,
  holiday_pay integer,
  total_pay integer,
  bank_name text,
  account_number_masked text,
  status text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
WITH params AS (
  SELECT
    date_trunc('month', _month)::date AS month_start,
    (date_trunc('month', _month) + interval '1 month')::date AS month_end
),
shifts AS (
  SELECT
    s.worker_id,
    s.work_date,
    (extract(epoch from (s.end_time - s.start_time)) / 3600.0)::numeric AS hours
  FROM public.attendance_shifts s
  JOIN params p ON true
  WHERE s.business_id = _business_id
    AND s.work_date >= p.month_start
    AND s.work_date < p.month_end
),
month_hours AS (
  SELECT
    sh.worker_id,
    COALESCE(sum(sh.hours), 0)::numeric AS work_hours
  FROM shifts sh
  GROUP BY sh.worker_id
),
weekly_hours AS (
  SELECT
    sh.worker_id,
    date_trunc('week', sh.work_date)::date AS week_start,
    sum(sh.hours)::numeric AS week_hours
  FROM shifts sh
  GROUP BY sh.worker_id, date_trunc('week', sh.work_date)::date
),
holiday_hours AS (
  SELECT
    wh.worker_id,
    COALESCE(sum(
      CASE
        WHEN wh.week_hours >= 15 THEN (wh.week_hours / 40.0) * 8.0
        ELSE 0
      END
    ), 0)::numeric AS holiday_hours
  FROM weekly_hours wh
  GROUP BY wh.worker_id
)
SELECT
  mh.worker_id,
  COALESCE(pf.display_name, '알바생') AS display_name,
  '파트타이머'::text AS role_label,
  mh.work_hours,
  ec.hourly_wage,
  round(mh.work_hours * ec.hourly_wage)::int AS base_pay,
  round(COALESCE(hh.holiday_hours, 0) * ec.hourly_wage)::int AS holiday_pay,
  (round(mh.work_hours * ec.hourly_wage)::int + round(COALESCE(hh.holiday_hours, 0) * ec.hourly_wage)::int) AS total_pay,
  COALESCE(wpa.bank_name, '-') AS bank_name,
  COALESCE(wpa.account_number_masked, '-') AS account_number_masked,
  CASE WHEN pc.id IS NULL THEN 'pending' ELSE 'confirmed' END AS status
FROM month_hours mh
JOIN public.employment_contracts ec
  ON ec.business_id = _business_id AND ec.worker_id = mh.worker_id
LEFT JOIN public.profiles pf
  ON pf.user_id = mh.worker_id
LEFT JOIN public.worker_payment_accounts wpa
  ON wpa.business_id = _business_id AND wpa.worker_id = mh.worker_id
LEFT JOIN params p ON true
LEFT JOIN public.payroll_confirmations pc
  ON pc.business_id = _business_id
 AND pc.worker_id = mh.worker_id
 AND pc.month = p.month_start
LEFT JOIN holiday_hours hh
  ON hh.worker_id = mh.worker_id
ORDER BY display_name;
$$;

-- Make confirm_payroll idempotent
CREATE OR REPLACE FUNCTION public.confirm_payroll(
  _business_id uuid,
  _month date,
  _worker_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  month_start date := date_trunc('month', _month)::date;
BEGIN
  INSERT INTO public.payroll_confirmations (business_id, month, worker_id, confirmed_by)
  VALUES (_business_id, month_start, _worker_id, auth.uid())
  ON CONFLICT (business_id, worker_id, month)
  DO UPDATE SET confirmed_at = now(), confirmed_by = EXCLUDED.confirmed_by;
END;
$$;