-- Allow owners to view worker profiles (display_name/real_name) for workers who belong to their businesses.
-- This enables the Attendance Request inbox to show which worker sent each request.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- Create policy only if it doesn't already exist
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'Owners can view profiles of workers in their businesses'
  ) THEN
    CREATE POLICY "Owners can view profiles of workers in their businesses"
    ON public.profiles
    FOR SELECT
    USING (
      EXISTS (
        SELECT 1
        FROM public.business_members bm
        JOIN public.businesses b ON b.id = bm.business_id
        WHERE bm.worker_id = profiles.user_id
          AND b.owner_id = auth.uid()
      )
    );
  END IF;
END $$;
