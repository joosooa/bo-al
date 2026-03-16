-- Allow owners to insert attendance time logs for their businesses (needed for upsert when a row doesn't exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'attendance_time_logs'
      AND policyname = 'Owners can insert attendance time logs for their businesses'
  ) THEN
    CREATE POLICY "Owners can insert attendance time logs for their businesses"
    ON public.attendance_time_logs
    FOR INSERT
    TO authenticated
    WITH CHECK (
      EXISTS (
        SELECT 1
        FROM public.businesses b
        WHERE b.id = attendance_time_logs.business_id
          AND b.owner_id = auth.uid()
      )
    );
  END IF;
END $$;

-- Ensure RLS is enabled
ALTER TABLE public.attendance_time_logs ENABLE ROW LEVEL SECURITY;