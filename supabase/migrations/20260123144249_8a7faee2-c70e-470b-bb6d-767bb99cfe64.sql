-- Fix payroll summary to keep holiday pay logic while enforcing minimum wage = 10,320

CREATE OR REPLACE FUNCTION public.get_payroll_month_summary(_business_id uuid, _month date)
 RETURNS TABLE(worker_id uuid, display_name text, role_label text, work_hours numeric, hourly_wage integer, base_pay integer, holiday_pay integer, total_pay integer, bank_name text, account_number_masked text, status text, review_required boolean, incomplete_log_days integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
WITH params AS (
  SELECT
    date_trunc('month', _month)::date AS month_start,
    (date_trunc('month', _month) + interval '1 month')::date AS month_end,
    10320::int AS min_wage
),
complete_logs AS (
  SELECT
    l.worker_id,
    l.work_date,
    (extract(epoch from (l.clock_out_time - l.clock_in_time)) / 3600.0)::numeric AS total_hours,
    CASE
      WHEN (extract(epoch from (l.clock_out_time - l.clock_in_time)) / 3600.0) >= 8 THEN 1.0
      WHEN (extract(epoch from (l.clock_out_time - l.clock_in_time)) / 3600.0) >= 4 THEN 0.5
      ELSE 0.0
    END AS break_hours,
    (
      (extract(epoch from (l.clock_out_time - l.clock_in_time)) / 3600.0)::numeric -
      CASE
        WHEN (extract(epoch from (l.clock_out_time - l.clock_in_time)) / 3600.0) >= 8 THEN 1.0
        WHEN (extract(epoch from (l.clock_out_time - l.clock_in_time)) / 3600.0) >= 4 THEN 0.5
        ELSE 0.0
      END
    )::numeric AS net_hours
  FROM public.attendance_time_logs l
  JOIN params p ON true
  WHERE l.business_id = _business_id
    AND l.work_date >= p.month_start
    AND l.work_date < p.month_end
    AND l.clock_in_time IS NOT NULL
    AND l.clock_out_time IS NOT NULL
),
incomplete_logs AS (
  SELECT
    l.worker_id,
    count(DISTINCT l.work_date)::int AS incomplete_log_days
  FROM public.attendance_time_logs l
  JOIN params p ON true
  WHERE l.business_id = _business_id
    AND l.work_date >= p.month_start
    AND l.work_date < p.month_end
    AND (l.clock_in_time IS NULL OR l.clock_out_time IS NULL)
  GROUP BY l.worker_id
),
month_hours_raw AS (
  SELECT
    cl.worker_id,
    COALESCE(sum(cl.net_hours), 0)::numeric AS work_hours_raw
  FROM complete_logs cl
  GROUP BY cl.worker_id
),
month_hours AS (
  SELECT
    mhr.worker_id,
    (floor(COALESCE(mhr.work_hours_raw, 0) * 2) / 2.0)::numeric AS work_hours
  FROM month_hours_raw mhr
),
weekly_hours AS (
  SELECT
    cl.worker_id,
    date_trunc('week', cl.work_date)::date AS week_start,
    sum(cl.net_hours)::numeric AS week_hours
  FROM complete_logs cl
  GROUP BY cl.worker_id, date_trunc('week', cl.work_date)::date
),
weekly_attendance AS (
  SELECT
    wh.worker_id,
    wh.week_start,
    wh.week_hours,
    ec.work_days_of_week,
    ec.end_date,
    ec.weekly_scheduled_hours,
    p.month_start,
    (p.month_end - interval '1 day')::date AS month_last_day,
    (
      SELECT count(*)::int
      FROM generate_series(
        GREATEST(wh.week_start, p.month_start),
        LEAST((wh.week_start + interval '6 day')::date, (p.month_end - interval '1 day')::date),
        interval '1 day'
      ) d
      WHERE extract(dow from d)::int = ANY(ec.work_days_of_week)
    ) AS expected_days,
    (
      SELECT count(DISTINCT cl2.work_date)::int
      FROM complete_logs cl2
      WHERE cl2.worker_id = wh.worker_id
        AND date_trunc('week', cl2.work_date)::date = wh.week_start
        AND extract(dow from cl2.work_date)::int = ANY(ec.work_days_of_week)
    ) AS actual_days
  FROM weekly_hours wh
  JOIN public.employment_contracts ec
    ON ec.business_id = _business_id AND ec.worker_id = wh.worker_id
  JOIN params p ON true
),
holiday_hours_raw AS (
  SELECT
    wa.worker_id,
    COALESCE(sum(
      CASE
        WHEN COALESCE(wa.weekly_scheduled_hours, wa.week_hours) >= 15
         AND wa.actual_days >= wa.expected_days
         AND (wa.end_date IS NULL OR wa.end_date >= (wa.week_start + interval '7 day')::date)
        THEN (COALESCE(wa.weekly_scheduled_hours, wa.week_hours) / 40.0) * 8.0
        ELSE 0
      END
    ), 0)::numeric AS holiday_hours_raw
  FROM weekly_attendance wa
  GROUP BY wa.worker_id
),
holiday_hours AS (
  SELECT
    hhr.worker_id,
    (floor(COALESCE(hhr.holiday_hours_raw, 0) * 2) / 2.0)::numeric AS holiday_hours
  FROM holiday_hours_raw hhr
)
SELECT
  ec.worker_id,
  COALESCE(pf.display_name, '알바생') AS display_name,
  '파트타이머'::text AS role_label,
  COALESCE(mh.work_hours, 0)::numeric AS work_hours,
  (SELECT min_wage FROM params) AS hourly_wage,
  floor(COALESCE(mh.work_hours, 0) * (SELECT min_wage FROM params))::int AS base_pay,
  floor(COALESCE(hh.holiday_hours, 0) * (SELECT min_wage FROM params))::int AS holiday_pay,
  (
    floor(COALESCE(mh.work_hours, 0) * (SELECT min_wage FROM params))::int +
    floor(COALESCE(hh.holiday_hours, 0) * (SELECT min_wage FROM params))::int
  ) AS total_pay,
  COALESCE(wpa.bank_name, '-') AS bank_name,
  COALESCE(wpa.account_number_masked, '-') AS account_number_masked,
  CASE WHEN pc.id IS NULL THEN 'pending' ELSE 'confirmed' END AS status,
  COALESCE(il.incomplete_log_days, 0) > 0 AS review_required,
  COALESCE(il.incomplete_log_days, 0)::int AS incomplete_log_days
FROM public.employment_contracts ec
LEFT JOIN params p ON true
LEFT JOIN month_hours mh
  ON mh.worker_id = ec.worker_id
LEFT JOIN public.profiles pf
  ON pf.user_id = ec.worker_id
LEFT JOIN public.worker_payment_accounts wpa
  ON wpa.business_id = _business_id AND wpa.worker_id = ec.worker_id
LEFT JOIN public.payroll_confirmations pc
  ON pc.business_id = _business_id
 AND pc.worker_id = ec.worker_id
 AND pc.month = p.month_start
LEFT JOIN holiday_hours hh
  ON hh.worker_id = ec.worker_id
LEFT JOIN incomplete_logs il
  ON il.worker_id = ec.worker_id
WHERE ec.business_id = _business_id
ORDER BY display_name;
$function$;
