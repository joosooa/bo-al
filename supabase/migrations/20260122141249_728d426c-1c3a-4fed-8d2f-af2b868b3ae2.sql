-- Fix migration (Postgres doesn't support CREATE POLICY IF NOT EXISTS)

-- 1) businesses.join_code
ALTER TABLE public.businesses
ADD COLUMN IF NOT EXISTS join_code TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='businesses_join_code_key'
  ) THEN
    CREATE UNIQUE INDEX businesses_join_code_key ON public.businesses(join_code) WHERE join_code IS NOT NULL;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.generate_join_code(len integer DEFAULT 6)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out text := '';
  i integer;
BEGIN
  IF len < 4 OR len > 12 THEN
    RAISE EXCEPTION 'len must be between 4 and 12';
  END IF;

  FOR i IN 1..len LOOP
    out := out || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  END LOOP;

  RETURN out;
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_business_join_code()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  attempts int := 0;
  candidate text;
BEGIN
  IF NEW.join_code IS NOT NULL AND length(NEW.join_code) > 0 THEN
    NEW.join_code := upper(trim(NEW.join_code));
    RETURN NEW;
  END IF;

  LOOP
    attempts := attempts + 1;
    candidate := public.generate_join_code(6);

    IF NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.join_code = candidate) THEN
      NEW.join_code := candidate;
      EXIT;
    END IF;

    IF attempts >= 10 THEN
      RAISE EXCEPTION 'Failed to generate unique join_code';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ensure_business_join_code ON public.businesses;
CREATE TRIGGER trg_ensure_business_join_code
BEFORE INSERT OR UPDATE ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.ensure_business_join_code();

-- 2) business_members
CREATE TABLE IF NOT EXISTS public.business_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, worker_id)
);

ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workers can view their own memberships" ON public.business_members;
CREATE POLICY "Workers can view their own memberships"
ON public.business_members
FOR SELECT
USING (auth.uid() = worker_id);

DROP POLICY IF EXISTS "Owners can view memberships for their businesses" ON public.business_members;
CREATE POLICY "Owners can view memberships for their businesses"
ON public.business_members
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "No direct insert to business_members" ON public.business_members;
CREATE POLICY "No direct insert to business_members"
ON public.business_members
FOR INSERT
WITH CHECK (false);

DROP POLICY IF EXISTS "Owners can delete memberships for their businesses" ON public.business_members;
CREATE POLICY "Owners can delete memberships for their businesses"
ON public.business_members
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

-- 3) attendance_shifts
CREATE TABLE IF NOT EXISTS public.attendance_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  work_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, worker_id, work_date, start_time, end_time)
);

ALTER TABLE public.attendance_shifts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workers can view their own shifts" ON public.attendance_shifts;
CREATE POLICY "Workers can view their own shifts"
ON public.attendance_shifts
FOR SELECT
USING (auth.uid() = worker_id);

DROP POLICY IF EXISTS "Owners can view shifts for their businesses" ON public.attendance_shifts;
CREATE POLICY "Owners can view shifts for their businesses"
ON public.attendance_shifts
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can insert shifts for their businesses" ON public.attendance_shifts;
CREATE POLICY "Owners can insert shifts for their businesses"
ON public.attendance_shifts
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can update shifts for their businesses" ON public.attendance_shifts;
CREATE POLICY "Owners can update shifts for their businesses"
ON public.attendance_shifts
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can delete shifts for their businesses" ON public.attendance_shifts;
CREATE POLICY "Owners can delete shifts for their businesses"
ON public.attendance_shifts
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

DROP TRIGGER IF EXISTS update_attendance_shifts_updated_at ON public.attendance_shifts;
CREATE TRIGGER update_attendance_shifts_updated_at
BEFORE UPDATE ON public.attendance_shifts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- 4) attendance change requests
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_request_type') THEN
    CREATE TYPE public.attendance_request_type AS ENUM ('add','delete','change');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_request_status') THEN
    CREATE TYPE public.attendance_request_status AS ENUM ('pending','approved','rejected');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.attendance_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  work_date date NOT NULL,
  type public.attendance_request_type NOT NULL,
  from_start time NULL,
  from_end time NULL,
  to_start time NULL,
  to_end time NULL,
  status public.attendance_request_status NOT NULL DEFAULT 'pending',
  decided_at timestamptz NULL,
  decided_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.attendance_change_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workers can create their own attendance change requests" ON public.attendance_change_requests;
CREATE POLICY "Workers can create their own attendance change requests"
ON public.attendance_change_requests
FOR INSERT
WITH CHECK (
  auth.uid() = worker_id
  AND EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.business_id = business_id
      AND bm.worker_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Workers can view their own attendance change requests" ON public.attendance_change_requests;
CREATE POLICY "Workers can view their own attendance change requests"
ON public.attendance_change_requests
FOR SELECT
USING (auth.uid() = worker_id);

DROP POLICY IF EXISTS "Owners can view requests for their businesses" ON public.attendance_change_requests;
CREATE POLICY "Owners can view requests for their businesses"
ON public.attendance_change_requests
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can update request status for their businesses" ON public.attendance_change_requests;
CREATE POLICY "Owners can update request status for their businesses"
ON public.attendance_change_requests
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = business_id AND b.owner_id = auth.uid()
  )
);

-- 5) join by code
CREATE OR REPLACE FUNCTION public.join_business_by_code(_join_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  b_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF _join_code IS NULL OR length(trim(_join_code)) < 4 OR length(trim(_join_code)) > 12 THEN
    RAISE EXCEPTION 'invalid join code';
  END IF;

  SELECT b.id INTO b_id
  FROM public.businesses b
  WHERE b.join_code = upper(trim(_join_code))
  LIMIT 1;

  IF b_id IS NULL THEN
    RAISE EXCEPTION 'business not found';
  END IF;

  INSERT INTO public.business_members (business_id, worker_id)
  VALUES (b_id, auth.uid())
  ON CONFLICT (business_id, worker_id) DO NOTHING;

  RETURN b_id;
END;
$$;

-- 6) owner decision function (approve/reject + apply)
CREATE OR REPLACE FUNCTION public.owner_decide_attendance_request(
  _request_id uuid,
  _decision public.attendance_request_status
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.attendance_change_requests%ROWTYPE;
  owner_ok boolean;
  affected int;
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

    INSERT INTO public.attendance_shifts (business_id, worker_id, work_date, start_time, end_time)
    VALUES (r.business_id, r.worker_id, r.work_date, r.to_start, r.to_end)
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

    UPDATE public.attendance_shifts s
    SET start_time = r.to_start,
        end_time = r.to_end,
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
$$;