import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export function useOwnerBusiness() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ["owner-business", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("businesses")
        .select("id,name,logo_url")
        .eq("owner_id", user!.id)
        .limit(1)
        .single();
      if (error) throw error;
      return data as { id: string; name: string; logo_url: string | null };
    },
  });

  return {
    business: query.data ?? null,
    businessId: query.data?.id ?? null,
    isLoading: query.isLoading,
    error: query.error,
  };
}
