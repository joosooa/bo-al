-- Ensure owners can delete notices in their business
ALTER TABLE public.business_notices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can delete notices" ON public.business_notices;
CREATE POLICY "Owners can delete notices"
ON public.business_notices
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = business_id
      AND b.owner_id = auth.uid()
  )
);
