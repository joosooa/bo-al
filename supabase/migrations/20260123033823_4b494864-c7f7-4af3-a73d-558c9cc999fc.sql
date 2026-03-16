-- 급여 계산 로직을 순수 근무시간(휴게시간 제외) 기준으로 수정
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
LANGUAGE sql
STABLE
SET search_path TO 'public'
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
    (extract(epoch from (s.end_time - s.start_time)) / 3600.0)::numeric AS total_hours,
    -- 휴게시간 계산: 4시간 이상 8시간 미만 = 30분, 8시간 이상 = 60분
    CASE
      WHEN (extract(epoch from (s.end_time - s.start_time)) / 3600.0) >= 8 THEN 1.0
      WHEN (extract(epoch from (s.end_time - s.start_time)) / 3600.0) >= 4 THEN 0.5
      ELSE 0.0
    END AS break_hours,
    (
      (extract(epoch from (s.end_time - s.start_time)) / 3600.0)::numeric -
      CASE
        WHEN (extract(epoch from (s.end_time - s.start_time)) / 3600.0) >= 8 THEN 1.0
        WHEN (extract(epoch from (s.end_time - s.start_time)) / 3600.0) >= 4 THEN 0.5
        ELSE 0.0
      END
    )::numeric AS net_hours
  FROM public.attendance_shifts s
  JOIN params p ON true
  WHERE s.business_id = _business_id
    AND s.work_date >= p.month_start
    AND s.work_date < p.month_end
),
month_hours AS (
  SELECT
    sh.worker_id,
    COALESCE(sum(sh.net_hours), 0)::numeric AS work_hours
  FROM shifts sh
  GROUP BY sh.worker_id
),
weekly_hours AS (
  SELECT
    sh.worker_id,
    date_trunc('week', sh.work_date)::date AS week_start,
    sum(sh.net_hours)::numeric AS week_hours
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