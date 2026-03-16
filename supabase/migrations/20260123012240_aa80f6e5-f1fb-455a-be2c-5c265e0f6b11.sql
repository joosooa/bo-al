-- Payroll / contracts / accounts / confirmations

CREATE TABLE IF NOT EXISTS public.employment_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  hourly_wage integer NOT NULL,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, worker_id)
);

CREATE TABLE IF NOT EXISTS public.worker_payment_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  bank_name text NOT NULL,
  account_number_masked text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, worker_id)
);

CREATE TABLE IF NOT EXISTS public.payroll_confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  month date NOT NULL, -- first day of month
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  confirmed_by uuid NOT NULL,
  UNIQUE (business_id, worker_id, month)
);

-- Keep updated_at fresh
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_employment_contracts_updated_at'
  ) THEN
    CREATE TRIGGER trg_employment_contracts_updated_at
    BEFORE UPDATE ON public.employment_contracts
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_worker_payment_accounts_updated_at'
  ) THEN
    CREATE TRIGGER trg_worker_payment_accounts_updated_at
    BEFORE UPDATE ON public.worker_payment_accounts
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

-- RLS
ALTER TABLE public.employment_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_payment_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_confirmations ENABLE ROW LEVEL SECURITY;

-- Policies: owners
CREATE POLICY "Owners can view contracts for their businesses"
ON public.employment_contracts
FOR SELECT
USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = employment_contracts.business_id AND b.owner_id = auth.uid()));

CREATE POLICY "Owners can insert/update contracts for their businesses"
ON public.employment_contracts
FOR ALL
USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = employment_contracts.business_id AND b.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = employment_contracts.business_id AND b.owner_id = auth.uid()));

CREATE POLICY "Owners can view payment accounts for their businesses"
ON public.worker_payment_accounts
FOR SELECT
USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = worker_payment_accounts.business_id AND b.owner_id = auth.uid()));

CREATE POLICY "Owners can insert/update payment accounts for their businesses"
ON public.worker_payment_accounts
FOR ALL
USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = worker_payment_accounts.business_id AND b.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = worker_payment_accounts.business_id AND b.owner_id = auth.uid()));

CREATE POLICY "Owners can view confirmations for their businesses"
ON public.payroll_confirmations
FOR SELECT
USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = payroll_confirmations.business_id AND b.owner_id = auth.uid()));

CREATE POLICY "Owners can create confirmations for their businesses"
ON public.payroll_confirmations
FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = payroll_confirmations.business_id AND b.owner_id = auth.uid()) AND confirmed_by = auth.uid());

-- Workers: allow reading their own contract/account/confirmation
CREATE POLICY "Workers can view their own contract"
ON public.employment_contracts
FOR SELECT
USING (auth.uid() = worker_id);

CREATE POLICY "Workers can view their own payment account"
ON public.worker_payment_accounts
FOR SELECT
USING (auth.uid() = worker_id);

CREATE POLICY "Workers can view their own payroll confirmations"
ON public.payroll_confirmations
FOR SELECT
USING (auth.uid() = worker_id);

-- RPC: payroll summary for a month
CREATE OR REPLACE FUNCTION public.get_payroll_month_summary(_business_id uuid, _month date)
RETURNS TABLE(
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
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  m_start date := date_trunc('month', _month)::date;
  m_end date := (date_trunc('month', _month) + interval '1 month')::date;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  -- owner check
  IF NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = _business_id AND b.owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  RETURN QUERY
  WITH members AS (
    SELECT bm.worker_id
    FROM public.business_members bm
    WHERE bm.business_id = _business_id
  ),
  wage AS (
    SELECT ec.worker_id, ec.hourly_wage
    FROM public.employment_contracts ec
    WHERE ec.business_id = _business_id
  ),
  acct AS (
    SELECT a.worker_id, a.bank_name, a.account_number_masked
    FROM public.worker_payment_accounts a
    WHERE a.business_id = _business_id
  ),
  shifts AS (
    SELECT s.worker_id,
           s.work_date,
           EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 3600.0 AS hours
    FROM public.attendance_shifts s
    WHERE s.business_id = _business_id
      AND s.work_date >= m_start
      AND s.work_date < m_end
  ),
  month_hours AS (
    SELECT worker_id, COALESCE(SUM(hours),0) AS work_hours
    FROM shifts
    GROUP BY worker_id
  ),
  -- weekly aggregation for holiday pay (주휴): if weekly hours >= 15
  weekly AS (
    SELECT worker_id,
           date_trunc('week', work_date)::date AS week_start,
           COALESCE(SUM(hours),0) AS week_hours
    FROM shifts
    GROUP BY worker_id, date_trunc('week', work_date)
  ),
  holiday_hours AS (
    SELECT worker_id,
           COALESCE(SUM(
             CASE WHEN week_hours >= 15
                  THEN (week_hours / 40.0) * 8.0
                  ELSE 0 END
           ),0) AS holiday_hours
    FROM weekly
    GROUP BY worker_id
  )
  SELECT
    m.worker_id,
    COALESCE(p.display_name, p.real_name, '직원') AS display_name,
    COALESCE('알바생', '알바생') AS role_label,
    ROUND(COALESCE(mh.work_hours,0)::numeric, 1) AS work_hours,
    COALESCE(w.hourly_wage, 10000) AS hourly_wage,
    (COALESCE(w.hourly_wage,10000) * COALESCE(mh.work_hours,0))::int AS base_pay,
    (COALESCE(w.hourly_wage,10000) * COALESCE(hh.holiday_hours,0))::int AS holiday_pay,
    ((COALESCE(w.hourly_wage,10000) * COALESCE(mh.work_hours,0))
      + (COALESCE(w.hourly_wage,10000) * COALESCE(hh.holiday_hours,0)))::int AS total_pay,
    COALESCE(a.bank_name, '은행') AS bank_name,
    COALESCE(a.account_number_masked, '***-****-****-**') AS account_number_masked,
    CASE WHEN EXISTS (
      SELECT 1 FROM public.payroll_confirmations pc
      WHERE pc.business_id = _business_id
        AND pc.worker_id = m.worker_id
        AND pc.month = m_start
    ) THEN 'confirmed' ELSE 'pending' END AS status
  FROM members m
  LEFT JOIN public.profiles p ON p.user_id = m.worker_id
  LEFT JOIN month_hours mh ON mh.worker_id = m.worker_id
  LEFT JOIN holiday_hours hh ON hh.worker_id = m.worker_id
  LEFT JOIN wage w ON w.worker_id = m.worker_id
  LEFT JOIN acct a ON a.worker_id = m.worker_id
  ORDER BY display_name;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_payroll_month_summary(uuid, date) TO anon, authenticated;

-- RPC: confirm payroll for worker/month
CREATE OR REPLACE FUNCTION public.confirm_payroll(_business_id uuid, _worker_id uuid, _month date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  m_start date := date_trunc('month', _month)::date;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = _business_id AND b.owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  INSERT INTO public.payroll_confirmations (business_id, worker_id, month, confirmed_by)
  VALUES (_business_id, _worker_id, m_start, auth.uid())
  ON CONFLICT (business_id, worker_id, month)
  DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_payroll(uuid, uuid, date) TO anon, authenticated;