-- Allow owners to withdraw payroll confirmations by deleting their business rows
ALTER TABLE public.payroll_confirmations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'payroll_confirmations'
      AND policyname = 'Owners can delete confirmations for their businesses'
  ) THEN
    CREATE POLICY "Owners can delete confirmations for their businesses"
    ON public.payroll_confirmations
    FOR DELETE
    TO authenticated
    USING (
      EXISTS (
        SELECT 1
        FROM public.businesses b
        WHERE b.id = payroll_confirmations.business_id
          AND b.owner_id = auth.uid()
      )
    );
  END IF;
END $$;