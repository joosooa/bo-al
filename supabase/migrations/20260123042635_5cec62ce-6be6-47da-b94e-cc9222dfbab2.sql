-- 1) Store "worker change" target on request
ALTER TABLE public.attendance_change_requests
ADD COLUMN IF NOT EXISTS to_worker_id uuid;

-- 2) Mark shifts created/updated from approved requests (for calendar +/change indicators)
ALTER TABLE public.attendance_shifts
ADD COLUMN IF NOT EXISTS request_origin public.attendance_request_type,
ADD COLUMN IF NOT EXISTS request_id uuid;

CREATE INDEX IF NOT EXISTS idx_attendance_shifts_request_id ON public.attendance_shifts (request_id);

-- 3) Update owner approval function: change means "worker change" (time stays)
CREATE OR REPLACE FUNCTION public.owner_decide_attendance_request(
  _request_id uuid,
  _decision public.attendance_request_status,
  _to_worker_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r public.attendance_change_requests%ROWTYPE;
  owner_ok boolean;
  affected int;
  target_worker uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF _decision NOT IN ('approved','rejected') THEN
    RAISE EXCEPTION 'invalid decision';
  END IF;

  SELECT * INTO r
  FROM public.attendance_change_requests
  WHERE id = _request_id
  FOR UPDATE;

  IF r.id IS NULL THEN
    RAISE EXCEPTION 'request not found';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = r.business_id AND b.owner_id = auth.uid()
  ) INTO owner_ok;

  IF NOT owner_ok THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  IF r.status <> 'pending' THEN
    RAISE EXCEPTION 'already decided';
  END IF;

  IF _decision = 'rejected' THEN
    UPDATE public.attendance_change_requests
    SET status = 'rejected', decided_at = now(), decided_by = auth.uid()
    WHERE id = r.id;
    RETURN;
  END IF;

  IF r.type = 'add' THEN
    IF r.to_start IS NULL OR r.to_end IS NULL THEN
      RAISE EXCEPTION 'missing to_* for add';
    END IF;

    INSERT INTO public.attendance_shifts (
      business_id, worker_id, work_date, start_time, end_time,
      request_origin, request_id
    )
    VALUES (
      r.business_id, r.worker_id, r.work_date, r.to_start, r.to_end,
      'add', r.id
    )
    ON CONFLICT DO NOTHING;

  ELSIF r.type = 'delete' THEN
    IF r.from_start IS NULL OR r.from_end IS NULL THEN
      RAISE EXCEPTION 'missing from_* for delete';
    END IF;

    DELETE FROM public.attendance_shifts s
    WHERE s.business_id = r.business_id
      AND s.worker_id = r.worker_id
      AND s.work_date = r.work_date
      AND s.start_time = r.from_start
      AND s.end_time = r.from_end;

    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected = 0 THEN
      RAISE EXCEPTION 'matching shift not found for delete';
    END IF;

  ELSE
    -- CHANGE = worker reassignment (time stays the same)
    IF r.from_start IS NULL OR r.from_end IS NULL THEN
      RAISE EXCEPTION 'missing from_* for change';
    END IF;

    target_worker := COALESCE(_to_worker_id, r.to_worker_id);
    IF target_worker IS NULL THEN
      RAISE EXCEPTION 'missing to_worker_id for change';
    END IF;
    IF target_worker = r.worker_id THEN
      RAISE EXCEPTION 'to_worker_id must be different';
    END IF;

    -- ensure target worker is a member of the same business
    IF NOT EXISTS (
      SELECT 1 FROM public.business_members bm
      WHERE bm.business_id = r.business_id
        AND bm.worker_id = target_worker
    ) THEN
      RAISE EXCEPTION 'target worker not in business';
    END IF;

    UPDATE public.attendance_shifts s
    SET worker_id = target_worker,
        updated_at = now(),
        request_origin = 'change',
        request_id = r.id
    WHERE s.business_id = r.business_id
      AND s.worker_id = r.worker_id
      AND s.work_date = r.work_date
      AND s.start_time = r.from_start
      AND s.end_time = r.from_end;

    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected = 0 THEN
      RAISE EXCEPTION 'matching shift not found for change';
    END IF;

    UPDATE public.attendance_change_requests
    SET to_worker_id = target_worker
    WHERE id = r.id;
  END IF;

  UPDATE public.attendance_change_requests
  SET status = 'approved', decided_at = now(), decided_by = auth.uid()
  WHERE id = r.id;
END;
$function$;