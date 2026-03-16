-- Attendance clock-in/out logs (per worker per day)
CREATE TABLE IF NOT EXISTS public.attendance_time_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  work_date date NOT NULL,
  clock_in_time time,
  clock_out_time time,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, worker_id, work_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_time_logs_business_date
  ON public.attendance_time_logs (business_id, work_date);

ALTER TABLE public.attendance_time_logs ENABLE ROW LEVEL SECURITY;

-- updated_at trigger helper (safe to re-create)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_attendance_time_logs_updated_at ON public.attendance_time_logs;
CREATE TRIGGER update_attendance_time_logs_updated_at
BEFORE UPDATE ON public.attendance_time_logs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- RLS policies
DROP POLICY IF EXISTS "Owners can view attendance time logs for their businesses" ON public.attendance_time_logs;
CREATE POLICY "Owners can view attendance time logs for their businesses"
ON public.attendance_time_logs
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM businesses b
    WHERE b.id = attendance_time_logs.business_id
      AND b.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Workers can view their own attendance time logs" ON public.attendance_time_logs;
CREATE POLICY "Workers can view their own attendance time logs"
ON public.attendance_time_logs
FOR SELECT
USING (auth.uid() = worker_id);

DROP POLICY IF EXISTS "Workers can insert their own attendance time logs" ON public.attendance_time_logs;
CREATE POLICY "Workers can insert their own attendance time logs"
ON public.attendance_time_logs
FOR INSERT
WITH CHECK (
  auth.uid() = worker_id
  AND EXISTS (
    SELECT 1 FROM business_members bm
    WHERE bm.business_id = attendance_time_logs.business_id
      AND bm.worker_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Workers can update their own attendance time logs" ON public.attendance_time_logs;
CREATE POLICY "Workers can update their own attendance time logs"
ON public.attendance_time_logs
FOR UPDATE
USING (auth.uid() = worker_id)
WITH CHECK (auth.uid() = worker_id);

DROP POLICY IF EXISTS "Owners can update attendance time logs for their businesses" ON public.attendance_time_logs;
CREATE POLICY "Owners can update attendance time logs for their businesses"
ON public.attendance_time_logs
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM businesses b
    WHERE b.id = attendance_time_logs.business_id
      AND b.owner_id = auth.uid()
  )
);