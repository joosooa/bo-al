-- Ensure contracts bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('contracts', 'contracts', false)
ON CONFLICT (id) DO NOTHING;

-- Policies for contracts bucket
-- Read: worker who owns the contract form OR owner of the business
DROP POLICY IF EXISTS "Contracts: read own" ON storage.objects;
CREATE POLICY "Contracts: read own"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'contracts'
  AND EXISTS (
    SELECT 1
    FROM public.employment_contract_forms f
    WHERE f.business_id::text = (storage.foldername(name))[1]
      AND f.id::text = (storage.foldername(name))[2]
      AND (
        f.worker_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.businesses b
          WHERE b.id = f.business_id AND b.owner_id = auth.uid()
        )
      )
  )
);

-- Upload (insert): worker who owns the contract form OR owner of the business
DROP POLICY IF EXISTS "Contracts: upload own" ON storage.objects;
CREATE POLICY "Contracts: upload own"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'contracts'
  AND EXISTS (
    SELECT 1
    FROM public.employment_contract_forms f
    WHERE f.business_id::text = (storage.foldername(name))[1]
      AND f.id::text = (storage.foldername(name))[2]
      AND (
        f.worker_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.businesses b
          WHERE b.id = f.business_id AND b.owner_id = auth.uid()
        )
      )
  )
);

-- Update (for upsert=true): same rule as insert
DROP POLICY IF EXISTS "Contracts: update own" ON storage.objects;
CREATE POLICY "Contracts: update own"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'contracts'
  AND EXISTS (
    SELECT 1
    FROM public.employment_contract_forms f
    WHERE f.business_id::text = (storage.foldername(name))[1]
      AND f.id::text = (storage.foldername(name))[2]
      AND (
        f.worker_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.businesses b
          WHERE b.id = f.business_id AND b.owner_id = auth.uid()
        )
      )
  )
)
WITH CHECK (
  bucket_id = 'contracts'
  AND EXISTS (
    SELECT 1
    FROM public.employment_contract_forms f
    WHERE f.business_id::text = (storage.foldername(name))[1]
      AND f.id::text = (storage.foldername(name))[2]
      AND (
        f.worker_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.businesses b
          WHERE b.id = f.business_id AND b.owner_id = auth.uid()
        )
      )
  )
);