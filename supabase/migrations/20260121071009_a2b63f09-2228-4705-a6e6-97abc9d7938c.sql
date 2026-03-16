-- Add more fields to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS real_name TEXT,
ADD COLUMN IF NOT EXISTS birth_date DATE,
ADD COLUMN IF NOT EXISTS bio TEXT,
ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT false;

-- Create businesses table for owner users
CREATE TABLE public.businesses (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id UUID NOT NULL,
    name TEXT NOT NULL,
    business_type TEXT NOT NULL,
    address TEXT NOT NULL,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    gps_radius INTEGER DEFAULT 300,
    pay_cycle TEXT DEFAULT 'monthly',
    plan_type TEXT DEFAULT 'basic',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on businesses
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

-- RLS policies for businesses
CREATE POLICY "Owners can view their own businesses"
ON public.businesses
FOR SELECT
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can insert their own businesses"
ON public.businesses
FOR INSERT
WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners can update their own businesses"
ON public.businesses
FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete their own businesses"
ON public.businesses
FOR DELETE
USING (auth.uid() = owner_id);

-- Trigger for updated_at on businesses
CREATE TRIGGER update_businesses_updated_at
BEFORE UPDATE ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();