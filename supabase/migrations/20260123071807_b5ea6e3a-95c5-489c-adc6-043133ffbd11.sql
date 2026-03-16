-- Business notices (공지사항) + attendance request function fixes

-- 1) Table
CREATE TABLE IF NOT EXISTS public.business_notices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_notices_business_created
  ON public.business_notices (business_id, created_at DESC);

ALTER TABLE public.business_notices ENABLE ROW LEVEL SECURITY;

-- Policies (DROP then CREATE)
DROP POLICY IF EXISTS "Owners can view notices for their businesses" ON public.business_notices;
DROP POLICY IF EXISTS "Owners can create notices for their businesses" ON public.business_notices;
DROP POLICY IF EXISTS "Owners can update notices for their businesses" ON public.business_notices;
DROP POLICY IF EXISTS "Owners can delete notices for their businesses" ON public.business_notices;
DROP POLICY IF EXISTS "Workers can view notices for their businesses" ON public.business_notices;

CREATE POLICY "Owners can view notices for their businesses"
  ON public.business_notices
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_notices.business_id
        AND b.owner_id = auth.uid()
    )
  );

CREATE POLICY "Owners can create notices for their businesses"
  ON public.business_notices
  FOR INSERT
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_notices.business_id
        AND b.owner_id = auth.uid()
    )
  );

CREATE POLICY "Owners can update notices for their businesses"
  ON public.business_notices
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_notices.business_id
        AND b.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_notices.business_id
        AND b.owner_id = auth.uid()
    )
  );

CREATE POLICY "Owners can delete notices for their businesses"
  ON public.business_notices
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_notices.business_id
        AND b.owner_id = auth.uid()
    )
  );

CREATE POLICY "Workers can view notices for their businesses"
  ON public.business_notices
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.business_members bm
      WHERE bm.business_id = business_notices.business_id
        AND bm.worker_id = auth.uid()
    )
  );

DROP TRIGGER IF EXISTS update_business_notices_updated_at ON public.business_notices;
CREATE TRIGGER update_business_notices_updated_at
  BEFORE UPDATE ON public.business_notices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();


-- 2) Fix attendance request status toggle for CHANGE type (reassignment)
CREATE OR REPLACE FUNCTION public.owner_set_attendance_request_status(
  _request_id uuid,
  _next attendance_request_status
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
  cur public.attendance_request_status;
  target_worker uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF _next NOT IN ('approved','rejected') THEN
    RAISE EXCEPTION 'invalid next status';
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

  cur := r.status;

  IF cur = _next THEN
    RETURN;
  END IF;

  -- If currently approved, revert the applied change
  IF cur = 'approved' THEN
    IF r.type = 'add' THEN
      DELETE FROM public.attendance_shifts s
      WHERE s.business_id = r.business_id
        AND s.request_id = r.id;

      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected = 0 THEN
        IF r.to_start IS NULL OR r.to_end IS NULL THEN
          RAISE EXCEPTION 'missing to_* for add';
        END IF;
        DELETE FROM public.attendance_shifts s
        WHERE s.business_id = r.business_id
          AND s.worker_id = r.worker_id
          AND s.work_date = r.work_date
          AND s.start_time = r.to_start
          AND s.end_time = r.to_end;
      END IF;

    ELSIF r.type = 'delete' THEN
      IF r.from_start IS NULL OR r.from_end IS NULL THEN
        RAISE EXCEPTION 'missing from_* for delete';
      END IF;

      INSERT INTO public.attendance_shifts (
        business_id, worker_id, work_date, start_time, end_time,
        request_origin, request_id
      )
      VALUES (
        r.business_id, r.worker_id, r.work_date, r.from_start, r.from_end,
        r.type, r.id
      )
      ON CONFLICT DO NOTHING;

    ELSE
      -- change: revert worker reassignment (time stays the same)
      target_worker := COALESCE(r.to_worker_id, r.worker_id);

      UPDATE public.attendance_shifts s
      SET worker_id = r.worker_id,
          updated_at = now(),
          request_origin = r.type,
          request_id = r.id
      WHERE s.business_id = r.business_id
        AND s.worker_id = target_worker
        AND s.work_date = r.work_date
        AND s.start_time = r.from_start
        AND s.end_time = r.from_end;

      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected = 0 THEN
        RAISE EXCEPTION 'matching shift not found for revert(change)';
      END IF;
    END IF;
  END IF;

  -- If next is approved, apply the change
  IF _next = 'approved' THEN
    IF r.type = 'add' THEN
      IF r.to_start IS NULL OR r.to_end IS NULL THEN
        RAISE EXCEPTION 'missing to_* for add';
      END IF;

      INSERT INTO public.attendance_shifts (
        business_id, worker_id, work_date, start_time, end_time,
        request_origin, request_id
      )
      VALUES (r.business_id, r.worker_id, r.work_date, r.to_start, r.to_end, r.type, r.id)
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
      -- change: apply worker reassignment (time stays the same)
      target_worker := COALESCE(r.to_worker_id, NULL);
      IF target_worker IS NULL THEN
        RAISE EXCEPTION 'missing to_worker_id for change';
      END IF;
      IF target_worker = r.worker_id THEN
        RAISE EXCEPTION 'to_worker_id must be different';
      END IF;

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
          request_origin = r.type,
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
    END IF;
  END IF;

  UPDATE public.attendance_change_requests
  SET status = _next,
      decided_at = now(),
      decided_by = auth.uid()
  WHERE id = r.id;
END;
$function$;


-- 3) Make owner_decide_attendance_request(2 args) tolerant for CHANGE requests without to_start/to_end
CREATE OR REPLACE FUNCTION public.owner_decide_attendance_request(
  _request_id uuid,
  _decision attendance_request_status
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

  -- approved: apply
  IF r.type = 'add' THEN
    IF r.to_start IS NULL OR r.to_end IS NULL THEN
      RAISE EXCEPTION 'missing to_* for add';
    END IF;

    INSERT INTO public.attendance_shifts (business_id, worker_id, work_date, start_time, end_time, request_origin, request_id)
    VALUES (r.business_id, r.worker_id, r.work_date, r.to_start, r.to_end, r.type, r.id)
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
    target_worker := COALESCE(r.to_worker_id, r.worker_id);

    IF r.to_start IS NULL OR r.to_end IS NULL THEN
      -- worker reassignment only
      IF target_worker IS NULL OR target_worker = r.worker_id THEN
        RAISE EXCEPTION 'missing to_worker_id for change';
      END IF;

      UPDATE public.attendance_shifts s
      SET worker_id = target_worker,
          request_origin = r.type,
          request_id = r.id,
          updated_at = now()
      WHERE s.business_id = r.business_id
        AND s.worker_id = r.worker_id
        AND s.work_date = r.work_date
        AND s.start_time = r.from_start
        AND s.end_time = r.from_end;

      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected = 0 THEN
        RAISE EXCEPTION 'matching shift not found for change';
      END IF;
    ELSE
      -- time change + (optional) worker
      IF r.from_start IS NULL OR r.from_end IS NULL THEN
        RAISE EXCEPTION 'missing from_* for change';
      END IF;

      UPDATE public.attendance_shifts s
      SET start_time = r.to_start,
          end_time = r.to_end,
          worker_id = target_worker,
          request_origin = r.type,
          request_id = r.id,
          updated_at = now()
      WHERE s.business_id = r.business_id
        AND s.worker_id = r.worker_id
        AND s.work_date = r.work_date
        AND s.start_time = r.from_start
        AND s.end_time = r.from_end;

      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected = 0 THEN
        RAISE EXCEPTION 'matching shift not found for change';
      END IF;
    END IF;
  END IF;

  UPDATE public.attendance_change_requests
  SET status = 'approved', decided_at = now(), decided_by = auth.uid()
  WHERE id = r.id;
END;
$function$;