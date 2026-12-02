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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          margin_pct: number | null
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          margin_pct?: number | null
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          margin_pct?: number | null
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          admin_note: string
          code: string
          created_at: string
          delivery_time: string
          device_info: string
          id: string
          is_demo: boolean
          notes: string
          payment_method: string
          price_cents: number
          provider: string | null
          provider_fields: NonNullable<Json>
          provider_order_id: string | null
          provider_result: string
          provider_status: string
          provider_submitted_at: string | null
          receipt_path: string | null
          refunded: boolean
          service_id: string
          service_title: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          code?: string
          created_at?: string
          delivery_time?: string
          device_info?: string
          id?: string
          is_demo?: boolean
          notes?: string
          payment_method?: string
          price_cents: number
          provider?: string | null
          provider_fields?: NonNullable<Json>
          provider_order_id?: string | null
          provider_result?: string
          provider_status?: string
          provider_submitted_at?: string | null
          receipt_path?: string | null
          refunded?: boolean
          service_id: string
          service_title: string
          status?: string
          user_id: string
        }
        Update: {
          admin_note?: string
          code?: string
          created_at?: string
          delivery_time?: string
          device_info?: string
          id?: string
          is_demo?: boolean
          notes?: string
          payment_method?: string
          price_cents?: number
          provider?: string | null
          provider_fields?: NonNullable<Json>
          provider_order_id?: string | null
          provider_result?: string
          provider_status?: string
          provider_submitted_at?: string | null
          receipt_path?: string | null
          refunded?: boolean
          service_id?: string
          service_title?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_charges: {
        Row: {
          amount_cents: number
          bonus_cents: number
          br_code: string
          br_code_base64: string
          created_at: string
          credited_at: string | null
          dev_mode: boolean
          expires_at: string | null
          id: string
          provider_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          bonus_cents?: number
          br_code?: string
          br_code_base64?: string
          created_at?: string
          credited_at?: string | null
          dev_mode?: boolean
          expires_at?: string | null
          id?: string
          provider_id: string
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          bonus_cents?: number
          br_code?: string
          br_code_base64?: string
          created_at?: string
          credited_at?: string | null
          dev_mode?: boolean
          expires_at?: string | null
          id?: string
          provider_id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      pix_creation_guards: {
        Row: {
          attempts: string[]
          lease_id: string | null
          lease_until: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: string[]
          lease_id?: string | null
          lease_until?: string | null
          user_id: string
        }
        Update: {
          attempts?: string[]
          lease_id?: string | null
          lease_until?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          blocked: boolean
          created_at: string
          display_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          created_at?: string
          display_name?: string
          id: string
        }
        Update: {
          blocked?: boolean
          created_at?: string
          display_name?: string
          id?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          brand: string
          category: string
          category_id: string | null
          cost_usd: number | null
          created_at: string
          delivery_time: string
          description: string
          featured: boolean
          group_name: string
          id: string
          image_url: string | null
          is_new: boolean
          locked_fields: string[]
          manual_price_cents: number | null
          margin_pct: number | null
          max_qty: number | null
          min_qty: number | null
          original_description: string | null
          original_title: string | null
          price_cents: number
          provider: string
          provider_service_id: string | null
          provider_type: string | null
          region: string
          required_fields: NonNullable<Json>
          service_type: string
          subcategory: string
          synced_at: string | null
          title: string
          translated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand?: string
          category: string
          category_id?: string | null
          cost_usd?: number | null
          created_at?: string
          delivery_time?: string
          description?: string
          featured?: boolean
          group_name?: string
          id?: string
          image_url?: string | null
          is_new?: boolean
          locked_fields?: string[]
          manual_price_cents?: number | null
          margin_pct?: number | null
          max_qty?: number | null
          min_qty?: number | null
          original_description?: string | null
          original_title?: string | null
          price_cents: number
          provider?: string
          provider_service_id?: string | null
          provider_type?: string | null
          region?: string
          required_fields?: NonNullable<Json>
          service_type?: string
          subcategory?: string
          synced_at?: string | null
          title: string
          translated_at?: string | null
        }
        Update: {
          active?: boolean
          brand?: string
          category?: string
          category_id?: string | null
          cost_usd?: number | null
          created_at?: string
          delivery_time?: string
          description?: string
          featured?: boolean
          group_name?: string
          id?: string
          image_url?: string | null
          is_new?: boolean
          locked_fields?: string[]
          manual_price_cents?: number | null
          margin_pct?: number | null
          max_qty?: number | null
          min_qty?: number | null
          original_description?: string | null
          original_title?: string | null
          price_cents?: number
          provider?: string
          provider_service_id?: string | null
          provider_type?: string | null
          region?: string
          required_fields?: NonNullable<Json>
          service_type?: string
          subcategory?: string
          synced_at?: string | null
          title?: string
          translated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          default_margin_pct: number
          demo_mode: boolean
          id: number
          last_sync_at: string | null
          pix_key: string
          pix_recipient: string
          rounding: string
          telegram: string
          topup_bonus: NonNullable<Json>
          usd_rate: number
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          default_margin_pct?: number
          demo_mode?: boolean
          id?: number
          last_sync_at?: string | null
          pix_key?: string
          pix_recipient?: string
          rounding?: string
          telegram?: string
          topup_bonus?: NonNullable<Json>
          usd_rate?: number
          whatsapp?: string
        }
        Update: {
          default_margin_pct?: number
          demo_mode?: boolean
          id?: number
          last_sync_at?: string | null
          pix_key?: string
          pix_recipient?: string
          rounding?: string
          telegram?: string
          topup_bonus?: NonNullable<Json>
          usd_rate?: number
          whatsapp?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_admin: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          is_admin?: boolean
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_admin?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          code: string
          created_at: string
          id: string
          order_code: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          id?: string
          order_code?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id?: string
          whatsapp?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          order_code?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      sync_runs: {
        Row: {
          created: number
          error: string
          finished_at: string | null
          hidden: number
          id: string
          provider: string
          source: string
          started_at: string
          status: string
          translated: number
          updated: number
        }
        ComputedFields: never
        Insert: {
          created?: number
          error?: string
          finished_at?: string | null
          hidden?: number
          id?: string
          provider?: string
          source?: string
          started_at?: string
          status?: string
          translated?: number
          updated?: number
        }
        Update: {
          created?: number
          error?: string
          finished_at?: string | null
          hidden?: number
          id?: string
          provider?: string
          source?: string
          started_at?: string
          status?: string
          translated?: number
          updated?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_topups: {
        Row: {
          admin_note: string
          amount_cents: number
          code: string
          created_at: string
          id: string
          is_demo: boolean
          receipt_path: string | null
          reviewed_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          amount_cents: number
          code?: string
          created_at?: string
          id?: string
          is_demo?: boolean
          receipt_path?: string | null
          reviewed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          admin_note?: string
          amount_cents?: number
          code?: string
          created_at?: string
          id?: string
          is_demo?: boolean
          receipt_path?: string | null
          reviewed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount_cents: number
          created_at: string
          description: string
          id: string
          kind: string
          order_id: string | null
          topup_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          description?: string
          id?: string
          kind: string
          order_id?: string | null
          topup_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          description?: string
          id?: string
          kind?: string
          order_id?: string | null
          topup_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_topup_id_fkey"
            columns: ["topup_id"]
            isOneToOne: false
            referencedRelation: "wallet_topups"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_cents?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_balance: {
        Args: { _amount_cents: number; _reason: string; _user_id: string }
        Returns: number
      }
      admin_list_customers: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance_cents: number
          blocked: boolean
          created_at: string
          display_name: string
          email: string
          id: string
          orders_count: number
        }[]
      }
      admin_recalc_prices: { Args: Record<PropertyKey, never>; Returns: number }
      admin_set_blocked: {
        Args: { _blocked: boolean; _user_id: string }
        Returns: undefined
      }
      admin_sync_services: {
        Args: { _items: Json; _provider?: string }
        Returns: Json
      }
      admin_wallet_total: { Args: Record<PropertyKey, never>; Returns: number }
      calc_price_cents: {
        Args: { _cost: number; _margin: number; _rate: number }
        Returns: number
      }
      credit_pix_charge: {
        Args: { _provider_id: string }
        Returns: {
          amount_cents: number
          bonus_cents: number
          br_code: string
          br_code_base64: string
          created_at: string
          credited_at: string | null
          dev_mode: boolean
          expires_at: string | null
          id: string
          provider_id: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pix_charges"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      effective_price_cents: {
        Args: {
          _cat_margin: number
          _cost: number
          _default_margin: number
          _manual: number
          _rate: number
          _rounding: string
          _svc_margin: number
        }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_or_service: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      log_admin_action: {
        Args: { _action: string; _details: Json }
        Returns: undefined
      }
      place_order_v2: {
        Args: {
          _authorized: boolean
          _fields: Json
          _method: string
          _notes: string
          _service_id: string
        }
        Returns: {
          admin_note: string
          code: string
          created_at: string
          delivery_time: string
          device_info: string
          id: string
          is_demo: boolean
          notes: string
          payment_method: string
          price_cents: number
          provider: string | null
          provider_fields: NonNullable<Json>
          provider_order_id: string | null
          provider_result: string
          provider_status: string
          provider_submitted_at: string | null
          receipt_path: string | null
          refunded: boolean
          service_id: string
          service_title: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refund_order: {
        Args: { _order_id: string; _reason: string }
        Returns: {
          admin_note: string
          code: string
          created_at: string
          delivery_time: string
          device_info: string
          id: string
          is_demo: boolean
          notes: string
          payment_method: string
          price_cents: number
          provider: string | null
          provider_fields: NonNullable<Json>
          provider_order_id: string | null
          provider_result: string
          provider_status: string
          provider_submitted_at: string | null
          receipt_path: string | null
          refunded: boolean
          service_id: string
          service_title: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      release_pix_creation: {
        Args: { _lease_id: string; _user_id: string }
        Returns: undefined
      }
      request_topup: {
        Args: { _amount_cents: number }
        Returns: {
          admin_note: string
          amount_cents: number
          code: string
          created_at: string
          id: string
          is_demo: boolean
          receipt_path: string | null
          reviewed_at: string | null
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "wallet_topups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reserve_pix_creation: {
        Args: { _amount: number; _user_id: string }
        Returns: Json
      }
      review_topup: {
        Args: { _admin_note?: string; _approve: boolean; _topup_id: string }
        Returns: {
          admin_note: string
          amount_cents: number
          code: string
          created_at: string
          id: string
          is_demo: boolean
          receipt_path: string | null
          reviewed_at: string | null
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "wallet_topups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      round_price_cents: {
        Args: { _cents: number; _mode: string }
        Returns: number
      }
      submit_receipt: {
        Args: { _order_id: string; _path: string }
        Returns: undefined
      }
      submit_topup_receipt: {
        Args: { _path: string; _topup_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
