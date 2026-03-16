-- 1) Update existing approve/reject RPC to also support worker swap + track origin
CREATE OR REPLACE FUNCTION public.owner_decide_attendance_request(_request_id uuid, _decision public.attendance_request_status)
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
    IF r.from_start IS NULL OR r.from_end IS NULL OR r.to_start IS NULL OR r.to_end IS NULL THEN
      RAISE EXCEPTION 'missing from/to for change';
    END IF;

    target_worker := COALESCE(r.to_worker_id, r.worker_id);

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

  UPDATE public.attendance_change_requests
  SET status = 'approved', decided_at = now(), decided_by = auth.uid()
  WHERE id = r.id;
END;
$function$;

-- 2) New RPC: allow owners to change status after completion, while also reverting/applying shifts
CREATE OR REPLACE FUNCTION public.owner_set_attendance_request_status(
  _request_id uuid,
  _next public.attendance_request_status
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
      -- Prefer deleting the shift created by this request
      DELETE FROM public.attendance_shifts s
      WHERE s.business_id = r.business_id
        AND s.request_id = r.id;

      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected = 0 THEN
        -- Fallback: match by data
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

      INSERT INTO public.attendance_shifts (business_id, worker_id, work_date, start_time, end_time, request_origin, request_id)
      VALUES (r.business_id, r.worker_id, r.work_date, r.from_start, r.from_end, r.type, r.id)
      ON CONFLICT DO NOTHING;

    ELSE
      -- change: revert time and worker
      IF r.from_start IS NULL OR r.from_end IS NULL OR r.to_start IS NULL OR r.to_end IS NULL THEN
        RAISE EXCEPTION 'missing from/to for change';
      END IF;

      target_worker := COALESCE(r.to_worker_id, r.worker_id);

      UPDATE public.attendance_shifts s
      SET start_time = r.from_start,
          end_time = r.from_end,
          worker_id = r.worker_id,
          request_origin = r.type,
          request_id = r.id,
          updated_at = now()
      WHERE s.business_id = r.business_id
        AND s.work_date = r.work_date
        AND s.start_time = r.to_start
        AND s.end_time = r.to_end
        AND s.worker_id = target_worker;

      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected = 0 THEN
        RAISE EXCEPTION 'matching shift not found for revert(change)';
      END IF;
    END IF;
  END IF;

  -- If next is approved, apply the change (even if previously rejected)
  IF _next = 'approved' THEN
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
      IF r.from_start IS NULL OR r.from_end IS NULL OR r.to_start IS NULL OR r.to_end IS NULL THEN
        RAISE EXCEPTION 'missing from/to for change';
      END IF;

      target_worker := COALESCE(r.to_worker_id, r.worker_id);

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
  SET status = _next,
      decided_at = now(),
      decided_by = auth.uid()
  WHERE id = r.id;
END;
$function$;