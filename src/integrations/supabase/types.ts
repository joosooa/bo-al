export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      attendance_change_requests: {
        Row: {
          business_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          from_end: string | null
          from_start: string | null
          id: string
          status: Database["public"]["Enums"]["attendance_request_status"]
          to_end: string | null
          to_start: string | null
          to_worker_id: string | null
          type: Database["public"]["Enums"]["attendance_request_type"]
          work_date: string
          worker_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          from_end?: string | null
          from_start?: string | null
          id?: string
          status?: Database["public"]["Enums"]["attendance_request_status"]
          to_end?: string | null
          to_start?: string | null
          to_worker_id?: string | null
          type: Database["public"]["Enums"]["attendance_request_type"]
          work_date: string
          worker_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          from_end?: string | null
          from_start?: string | null
          id?: string
          status?: Database["public"]["Enums"]["attendance_request_status"]
          to_end?: string | null
          to_start?: string | null
          to_worker_id?: string | null
          type?: Database["public"]["Enums"]["attendance_request_type"]
          work_date?: string
          worker_id?: string
        }
        Relationships: []
      }
      attendance_shifts: {
        Row: {
          business_id: string
          created_at: string
          end_time: string
          id: string
          request_id: string | null
          request_origin:
            | Database["public"]["Enums"]["attendance_request_type"]
            | null
          start_time: string
          updated_at: string
          work_date: string
          worker_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          end_time: string
          id?: string
          request_id?: string | null
          request_origin?:
            | Database["public"]["Enums"]["attendance_request_type"]
            | null
          start_time: string
          updated_at?: string
          work_date: string
          worker_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          end_time?: string
          id?: string
          request_id?: string | null
          request_origin?:
            | Database["public"]["Enums"]["attendance_request_type"]
            | null
          start_time?: string
          updated_at?: string
          work_date?: string
          worker_id?: string
        }
        Relationships: []
      }
      attendance_time_logs: {
        Row: {
          business_id: string
          clock_in_time: string | null
          clock_out_time: string | null
          created_at: string
          id: string
          updated_at: string
          work_date: string
          worker_id: string
        }
        Insert: {
          business_id: string
          clock_in_time?: string | null
          clock_out_time?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          work_date: string
          worker_id: string
        }
        Update: {
          business_id?: string
          clock_in_time?: string | null
          clock_out_time?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          work_date?: string
          worker_id?: string
        }
        Relationships: []
      }
      business_members: {
        Row: {
          business_id: string
          created_at: string
          id: string
          worker_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          worker_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          worker_id?: string
        }
        Relationships: []
      }
      business_notices: {
        Row: {
          business_id: string
          content: string
          created_at: string
          created_by: string
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          business_id: string
          content: string
          created_at?: string
          created_by: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      businesses: {
        Row: {
          address: string
          business_type: string
          created_at: string
          gps_radius: number | null
          id: string
          join_code: string | null
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          name: string
          owner_id: string
          pay_cycle: string | null
          plan_type: string | null
          updated_at: string
        }
        Insert: {
          address: string
          business_type: string
          created_at?: string
          gps_radius?: number | null
          id?: string
          join_code?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          name: string
          owner_id: string
          pay_cycle?: string | null
          plan_type?: string | null
          updated_at?: string
        }
        Update: {
          address?: string
          business_type?: string
          created_at?: string
          gps_radius?: number | null
          id?: string
          join_code?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          name?: string
          owner_id?: string
          pay_cycle?: string | null
          plan_type?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          business_id: string
          content: string
          created_at: string
          id: string
          sender_role: string
          sender_user_id: string | null
          thread_id: string
        }
        Insert: {
          business_id: string
          content: string
          created_at?: string
          id?: string
          sender_role: string
          sender_user_id?: string | null
          thread_id: string
        }
        Update: {
          business_id?: string
          content?: string
          created_at?: string
          id?: string
          sender_role?: string
          sender_user_id?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          business_id: string
          created_at: string
          display_name: string
          id: string
          kind: string
          role_label: string
          updated_at: string
          worker_id: string | null
        }
        Insert: {
          business_id: string
          created_at?: string
          display_name: string
          id?: string
          kind: string
          role_label?: string
          updated_at?: string
          worker_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          display_name?: string
          id?: string
          kind?: string
          role_label?: string
          updated_at?: string
          worker_id?: string | null
        }
        Relationships: []
      }
      employee_memos: {
        Row: {
          business_id: string
          created_at: string
          id: string
          memo: string
          owner_id: string
          updated_at: string
          worker_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          memo?: string
          owner_id: string
          updated_at?: string
          worker_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          memo?: string
          owner_id?: string
          updated_at?: string
          worker_id?: string
        }
        Relationships: []
      }
      employment_contract_forms: {
        Row: {
          business_id: string
          created_at: string
          id: string
          owner_id: string
          payload: Json
          pdf_path: string | null
          status: Database["public"]["Enums"]["contract_form_status"]
          updated_at: string
          worker_id: string
          worker_signature_path: string | null
          worker_signed_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          owner_id: string
          payload?: Json
          pdf_path?: string | null
          status?: Database["public"]["Enums"]["contract_form_status"]
          updated_at?: string
          worker_id: string
          worker_signature_path?: string | null
          worker_signed_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          payload?: Json
          pdf_path?: string | null
          status?: Database["public"]["Enums"]["contract_form_status"]
          updated_at?: string
          worker_id?: string
          worker_signature_path?: string | null
          worker_signed_at?: string | null
        }
        Relationships: []
      }
      employment_contracts: {
        Row: {
          business_id: string
          created_at: string
          end_date: string | null
          hourly_wage: number
          id: string
          start_date: string
          updated_at: string
          weekly_scheduled_hours: number | null
          work_days_of_week: number[]
          worker_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          end_date?: string | null
          hourly_wage: number
          id?: string
          start_date?: string
          updated_at?: string
          weekly_scheduled_hours?: number | null
          work_days_of_week?: number[]
          worker_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          end_date?: string | null
          hourly_wage?: number
          id?: string
          start_date?: string
          updated_at?: string
          weekly_scheduled_hours?: number | null
          work_days_of_week?: number[]
          worker_id?: string
        }
        Relationships: []
      }
      job_applications: {
        Row: {
          created_at: string
          id: string
          posting_id: string
          status: Database["public"]["Enums"]["job_application_status"]
          updated_at: string
          worker_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          posting_id: string
          status?: Database["public"]["Enums"]["job_application_status"]
          updated_at?: string
          worker_id: string
        }
        Update: {
          created_at?: string
          id?: string
          posting_id?: string
          status?: Database["public"]["Enums"]["job_application_status"]
          updated_at?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_posting_fk"
            columns: ["posting_id"]
            isOneToOne: false
            referencedRelation: "local_job_postings"
            referencedColumns: ["id"]
          },
        ]
      }
      job_favorites: {
        Row: {
          created_at: string
          id: string
          posting_id: string
          worker_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          posting_id: string
          worker_id: string
        }
        Update: {
          created_at?: string
          id?: string
          posting_id?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_favorites_posting_fk"
            columns: ["posting_id"]
            isOneToOne: false
            referencedRelation: "local_job_postings"
            referencedColumns: ["id"]
          },
        ]
      }
      local_job_postings: {
        Row: {
          address_short: string
          created_at: string
          description: string
          distance_km: number
          hourly_wage: number
          id: string
          image_url: string | null
          store_name: string
          tags: string[]
          time_range: string
          title: string
          weekdays: number[]
        }
        Insert: {
          address_short: string
          created_at?: string
          description?: string
          distance_km?: number
          hourly_wage: number
          id?: string
          image_url?: string | null
          store_name: string
          tags?: string[]
          time_range: string
          title: string
          weekdays?: number[]
        }
        Update: {
          address_short?: string
          created_at?: string
          description?: string
          distance_km?: number
          hourly_wage?: number
          id?: string
          image_url?: string | null
          store_name?: string
          tags?: string[]
          time_range?: string
          title?: string
          weekdays?: number[]
        }
        Relationships: []
      }
      payroll_confirmations: {
        Row: {
          business_id: string
          confirmed_at: string
          confirmed_by: string
          id: string
          month: string
          worker_id: string
        }
        Insert: {
          business_id: string
          confirmed_at?: string
          confirmed_by: string
          id?: string
          month: string
          worker_id: string
        }
        Update: {
          business_id?: string
          confirmed_at?: string
          confirmed_by?: string
          id?: string
          month?: string
          worker_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          birth_date: string | null
          created_at: string
          display_name: string | null
          id: string
          marketing_consent: boolean | null
          onboarding_completed: boolean | null
          phone: string | null
          real_name: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          birth_date?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          marketing_consent?: boolean | null
          onboarding_completed?: boolean | null
          phone?: string | null
          real_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          birth_date?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          marketing_consent?: boolean | null
          onboarding_completed?: boolean | null
          phone?: string | null
          real_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_inquiries: {
        Row: {
          created_at: string
          id: string
          message: string
          role: Database["public"]["Enums"]["app_role"]
          status: string
          subject: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          role: Database["public"]["Enums"]["app_role"]
          status?: string
          subject: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      worker_payment_accounts: {
        Row: {
          account_number_masked: string
          bank_name: string
          business_id: string
          created_at: string
          id: string
          updated_at: string
          worker_id: string
        }
        Insert: {
          account_number_masked: string
          bank_name: string
          business_id: string
          created_at?: string
          id?: string
          updated_at?: string
          worker_id: string
        }
        Update: {
          account_number_masked?: string
          bank_name?: string
          business_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          worker_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      confirm_payroll: {
        Args: { _business_id: string; _month: string; _worker_id: string }
        Returns: undefined
      }
      generate_join_code: { Args: { len?: number }; Returns: string }
      get_payroll_month_summary: {
        Args: { _business_id: string; _month: string }
        Returns: {
          account_number_masked: string
          bank_name: string
          base_pay: number
          display_name: string
          holiday_pay: number
          hourly_wage: number
          incomplete_log_days: number
          review_required: boolean
          role_label: string
          status: string
          total_pay: number
          work_hours: number
          worker_id: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      join_business_by_code: { Args: { _join_code: string }; Returns: string }
      owner_decide_attendance_request:
        | {
            Args: {
              _decision: Database["public"]["Enums"]["attendance_request_status"]
              _request_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              _decision: Database["public"]["Enums"]["attendance_request_status"]
              _request_id: string
              _to_worker_id?: string
            }
            Returns: undefined
          }
      owner_set_attendance_request_status: {
        Args: {
          _next: Database["public"]["Enums"]["attendance_request_status"]
          _request_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "OWNER" | "WORKER"
      attendance_request_status: "pending" | "approved" | "rejected"
      attendance_request_type: "add" | "delete" | "change"
      contract_form_status:
        | "requested"
        | "in_progress"
        | "submitted"
        | "finalized"
      job_application_status:
        | "support"
        | "chat"
        | "interview"
        | "accept"
        | "reject"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["OWNER", "WORKER"],
      attendance_request_status: ["pending", "approved", "rejected"],
      attendance_request_type: ["add", "delete", "change"],
      contract_form_status: [
        "requested",
        "in_progress",
        "submitted",
        "finalized",
      ],
      job_application_status: [
        "support",
        "chat",
        "interview",
        "accept",
        "reject",
      ],
    },
  },
} as const
