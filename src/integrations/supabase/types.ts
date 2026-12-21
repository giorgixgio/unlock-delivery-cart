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
      accountant_gift_items: {
        Row: {
          code: string
          display_title: string
          is_active: boolean
          unit_value: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          display_title: string
          is_active?: boolean
          unit_value?: number
          updated_at?: string
        }
        Update: {
          code?: string
          display_title?: string
          is_active?: boolean
          unit_value?: number
          updated_at?: string
        }
        Relationships: []
      }
      active_calls: {
        Row: {
          created_at: string
          customer_name: string | null
          device_id: string
          id: string
          operator_id: string
          order_id: string
          phone: string
          source_device: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name?: string | null
          device_id: string
          id?: string
          operator_id: string
          order_id: string
          phone: string
          source_device: string
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          device_id?: string
          id?: string
          operator_id?: string
          order_id?: string
          phone?: string
          source_device?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_calls_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_preferences: {
        Row: {
          default_store: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          default_store?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          default_store?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_users: {
        Row: {
          created_at: string
          email: string
          id: string
          is_active: boolean
          is_demo: boolean
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          role?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          role?: string
        }
        Relationships: []
      }
      batch_events: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          event_type: string
          id?: string
          payload?: NonNullable<Json>
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "batch_events_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_order_items_snapshot: {
        Row: {
          batch_id: string
          id: string
          order_id: string
          product_name: string
          qty: number
          sku: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          id?: string
          order_id: string
          product_name?: string
          qty?: number
          sku: string
        }
        Update: {
          batch_id?: string
          id?: string
          order_id?: string
          product_name?: string
          qty?: number
          sku?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_order_items_snapshot_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_orders: {
        Row: {
          batch_id: string
          id: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          id?: string
          order_id: string
        }
        Update: {
          batch_id?: string
          id?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_orders_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_print_jobs: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          id: string
          print_count: number
          print_type: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          print_count?: number
          print_type: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          print_count?: number
          print_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_print_jobs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batches: {
        Row: {
          created_at: string
          created_by: string | null
          export_count: number
          exported_at: string | null
          exported_by: string | null
          id: string
          name: string | null
          packing_list_print_count: number
          packing_list_printed_at: string | null
          packing_list_printed_by: string | null
          packing_slips_print_count: number
          packing_slips_printed_at: string | null
          packing_slips_printed_by: string | null
          released_at: string | null
          released_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          export_count?: number
          exported_at?: string | null
          exported_by?: string | null
          id?: string
          name?: string | null
          packing_list_print_count?: number
          packing_list_printed_at?: string | null
          packing_list_printed_by?: string | null
          packing_slips_print_count?: number
          packing_slips_printed_at?: string | null
          packing_slips_printed_by?: string | null
          released_at?: string | null
          released_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          export_count?: number
          exported_at?: string | null
          exported_by?: string | null
          id?: string
          name?: string | null
          packing_list_print_count?: number
          packing_list_printed_at?: string | null
          packing_list_printed_by?: string | null
          packing_slips_print_count?: number
          packing_slips_printed_at?: string | null
          packing_slips_printed_by?: string | null
          released_at?: string | null
          released_by?: string | null
          status?: string
        }
        Relationships: []
      }
      call_queue_pick_counts: {
        Row: {
          day: string
          operator: string
          picks: number
        }
        ComputedFields: never
        Insert: {
          day: string
          operator: string
          picks?: number
        }
        Update: {
          day?: string
          operator?: string
          picks?: number
        }
        Relationships: []
      }
      call_queue_settings: {
        Row: {
          backlog_mix: number
          catch_up_enabled: boolean
          catch_up_gap_minutes: number
          enabled_operators: string[]
          id: boolean
          lock_minutes: number
          manager_emails: string[]
          max_attempts: number
          morning_block_until: string
          night_first_call_after: string
          night_from: string
          night_retry_slot: string
          night_to: string
          operators_use_queue: boolean
          retry_every_n: number
          retry_gap_minutes: number
          updated_at: string
          updated_by: string | null
          work_end: string
          work_start: string
        }
        ComputedFields: never
        Insert: {
          backlog_mix?: number
          catch_up_enabled?: boolean
          catch_up_gap_minutes?: number
          enabled_operators?: string[]
          id?: boolean
          lock_minutes?: number
          manager_emails?: string[]
          max_attempts?: number
          morning_block_until?: string
          night_first_call_after?: string
          night_from?: string
          night_retry_slot?: string
          night_to?: string
          operators_use_queue?: boolean
          retry_every_n?: number
          retry_gap_minutes?: number
          updated_at?: string
          updated_by?: string | null
          work_end?: string
          work_start?: string
        }
        Update: {
          backlog_mix?: number
          catch_up_enabled?: boolean
          catch_up_gap_minutes?: number
          enabled_operators?: string[]
          id?: boolean
          lock_minutes?: number
          manager_emails?: string[]
          max_attempts?: number
          morning_block_until?: string
          night_first_call_after?: string
          night_from?: string
          night_retry_slot?: string
          night_to?: string
          operators_use_queue?: boolean
          retry_every_n?: number
          retry_gap_minutes?: number
          updated_at?: string
          updated_by?: string | null
          work_end?: string
          work_start?: string
        }
        Relationships: []
      }
      city_aliases: {
        Row: {
          alias_normalized: string
          canonical_city: string
          created_at: string
          id: string
          source: string
          zone_id: number | null
        }
        ComputedFields: never
        Insert: {
          alias_normalized: string
          canonical_city: string
          created_at?: string
          id?: string
          source: string
          zone_id?: number | null
        }
        Update: {
          alias_normalized?: string
          canonical_city?: string
          created_at?: string
          id?: string
          source?: string
          zone_id?: number | null
        }
        Relationships: []
      }
      courier_alert_settings: {
        Row: {
          is_enabled: boolean
          label: string
          rule_key: string
          sort_order: number
          threshold_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          is_enabled?: boolean
          label: string
          rule_key: string
          sort_order?: number
          threshold_days?: number
          updated_at?: string
        }
        Update: {
          is_enabled?: boolean
          label?: string
          rule_key?: string
          sort_order?: number
          threshold_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      courier_export_settings: {
        Row: {
          created_at: string
          dynamic_columns_map: NonNullable<Json>
          file_type: string
          fixed_columns_map: NonNullable<Json>
          id: string
          include_headers: boolean
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dynamic_columns_map?: NonNullable<Json>
          file_type?: string
          fixed_columns_map?: NonNullable<Json>
          id?: string
          include_headers?: boolean
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dynamic_columns_map?: NonNullable<Json>
          file_type?: string
          fixed_columns_map?: NonNullable<Json>
          id?: string
          include_headers?: boolean
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      courier_import_batches: {
        Row: {
          auto_linked_returns: number
          conflict_rows: number
          conflicts: NonNullable<Json>
          covered_from: string | null
          covered_to: string | null
          created_at: string
          error_message: string | null
          error_rows: number
          errors: NonNullable<Json>
          file_hash: string | null
          file_name: string
          finalized_at: string | null
          id: string
          linked_returns: number
          new_history_rows: number
          new_shipments: number
          order_count: number
          possible_returns: number
          skipped_rows: number
          status: string
          successful_rows: number
          total_rows: number
          unlinked_returns: number
          updated_at: string
          updated_shipments: number
          uploaded_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_linked_returns?: number
          conflict_rows?: number
          conflicts?: NonNullable<Json>
          covered_from?: string | null
          covered_to?: string | null
          created_at?: string
          error_message?: string | null
          error_rows?: number
          errors?: NonNullable<Json>
          file_hash?: string | null
          file_name: string
          finalized_at?: string | null
          id?: string
          linked_returns?: number
          new_history_rows?: number
          new_shipments?: number
          order_count?: number
          possible_returns?: number
          skipped_rows?: number
          status?: string
          successful_rows?: number
          total_rows?: number
          unlinked_returns?: number
          updated_at?: string
          updated_shipments?: number
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          auto_linked_returns?: number
          conflict_rows?: number
          conflicts?: NonNullable<Json>
          covered_from?: string | null
          covered_to?: string | null
          created_at?: string
          error_message?: string | null
          error_rows?: number
          errors?: NonNullable<Json>
          file_hash?: string | null
          file_name?: string
          finalized_at?: string | null
          id?: string
          linked_returns?: number
          new_history_rows?: number
          new_shipments?: number
          order_count?: number
          possible_returns?: number
          skipped_rows?: number
          status?: string
          successful_rows?: number
          total_rows?: number
          unlinked_returns?: number
          updated_at?: string
          updated_shipments?: number
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      courier_import_mappings: {
        Row: {
          data_type: string
          is_required: boolean
          label: string
          notes: string | null
          occurrence: number
          sort_order: number
          source_header: string | null
          target_field: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data_type?: string
          is_required?: boolean
          label: string
          notes?: string | null
          occurrence?: number
          sort_order?: number
          source_header?: string | null
          target_field: string
          updated_at?: string
        }
        Update: {
          data_type?: string
          is_required?: boolean
          label?: string
          notes?: string | null
          occurrence?: number
          sort_order?: number
          source_header?: string | null
          target_field?: string
          updated_at?: string
        }
        Relationships: []
      }
      courier_label_actions: {
        Row: {
          actor: string | null
          created_at: string
          group_key: string
          id: string
          kind: string
          title: string
          warehouse: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          group_key: string
          id?: string
          kind: string
          title: string
          warehouse?: string | null
        }
        Update: {
          actor?: string | null
          created_at?: string
          group_key?: string
          id?: string
          kind?: string
          title?: string
          warehouse?: string | null
        }
        Relationships: []
      }
      courier_shipments: {
        Row: {
          address: string | null
          city: string | null
          cod_amount: number | null
          comment_items: NonNullable<Json>
          comment_raw: string | null
          company_receives: number | null
          created_at: string
          current_courier_status: string | null
          customer_name: string | null
          derived_state: string | null
          derived_status: string | null
          final_status_date: string | null
          first_seen_at: string | null
          id: string
          is_return: boolean
          last_seen_at: string | null
          latest_status_date: string | null
          linked_original_tracking_number: string | null
          linked_return_tracking_number: string | null
          onway_extra_services_price: number | null
          onway_parent_tracking: string | null
          onway_shipping_price: number | null
          order_date: string | null
          order_number: string | null
          original_order_id: string | null
          phone: string | null
          phone_normalized: string | null
          pickup_date: string | null
          quantity: number | null
          receiver_name: string | null
          sender_name: string | null
          shipment_type: string | null
          sku: string | null
          source: string
          source_status_at: string | null
          status_changed_at: string | null
          tracking_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          cod_amount?: number | null
          comment_items?: NonNullable<Json>
          comment_raw?: string | null
          company_receives?: number | null
          created_at?: string
          current_courier_status?: string | null
          customer_name?: string | null
          derived_state?: string | null
          derived_status?: string | null
          final_status_date?: string | null
          first_seen_at?: string | null
          id?: string
          is_return?: boolean
          last_seen_at?: string | null
          latest_status_date?: string | null
          linked_original_tracking_number?: string | null
          linked_return_tracking_number?: string | null
          onway_extra_services_price?: number | null
          onway_parent_tracking?: string | null
          onway_shipping_price?: number | null
          order_date?: string | null
          order_number?: string | null
          original_order_id?: string | null
          phone?: string | null
          phone_normalized?: never
          pickup_date?: string | null
          quantity?: number | null
          receiver_name?: string | null
          sender_name?: string | null
          shipment_type?: string | null
          sku?: string | null
          source?: string
          source_status_at?: string | null
          status_changed_at?: string | null
          tracking_number: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          cod_amount?: number | null
          comment_items?: NonNullable<Json>
          comment_raw?: string | null
          company_receives?: number | null
          created_at?: string
          current_courier_status?: string | null
          customer_name?: string | null
          derived_state?: string | null
          derived_status?: string | null
          final_status_date?: string | null
          first_seen_at?: string | null
          id?: string
          is_return?: boolean
          last_seen_at?: string | null
          latest_status_date?: string | null
          linked_original_tracking_number?: string | null
          linked_return_tracking_number?: string | null
          onway_extra_services_price?: number | null
          onway_parent_tracking?: string | null
          onway_shipping_price?: number | null
          order_date?: string | null
          order_number?: string | null
          original_order_id?: string | null
          phone?: string | null
          phone_normalized?: never
          pickup_date?: string | null
          quantity?: number | null
          receiver_name?: string | null
          sender_name?: string | null
          shipment_type?: string | null
          sku?: string | null
          source?: string
          source_status_at?: string | null
          status_changed_at?: string | null
          tracking_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_shipments_original_order_id_fkey"
            columns: ["original_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_status_history: {
        Row: {
          cod_amount: number | null
          company_receives: number | null
          courier_shipment_id: string
          courier_status: string | null
          created_at: string
          derived_status: string | null
          id: string
          import_batch_id: string | null
          raw_row_json: Json | null
          source: string
          status_date: string | null
          tracking_number: string | null
        }
        ComputedFields: never
        Insert: {
          cod_amount?: number | null
          company_receives?: number | null
          courier_shipment_id: string
          courier_status?: string | null
          created_at?: string
          derived_status?: string | null
          id?: string
          import_batch_id?: string | null
          raw_row_json?: Json | null
          source?: string
          status_date?: string | null
          tracking_number?: string | null
        }
        Update: {
          cod_amount?: number | null
          company_receives?: number | null
          courier_shipment_id?: string
          courier_status?: string | null
          created_at?: string
          derived_status?: string | null
          id?: string
          import_batch_id?: string | null
          raw_row_json?: Json | null
          source?: string
          status_date?: string | null
          tracking_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_status_history_courier_shipment_id_fkey"
            columns: ["courier_shipment_id"]
            isOneToOne: false
            referencedRelation: "courier_shipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_status_history_import_batch_id_fkey"
            columns: ["import_batch_id"]
            isOneToOne: false
            referencedRelation: "courier_import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_status_map: {
        Row: {
          counts_as_collected_outbound: boolean
          courier_status: string
          is_return_collected: boolean
          is_return_in_transit: boolean
          label_en: string | null
          label_ka: string | null
          needs_review: boolean
          outbound_counts_as: string
          outbound_is_final: boolean
          outbound_state: string
          return_counts_as: string
          return_is_final: boolean
          return_state: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          counts_as_collected_outbound?: boolean
          courier_status: string
          is_return_collected?: boolean
          is_return_in_transit?: boolean
          label_en?: string | null
          label_ka?: string | null
          needs_review?: boolean
          outbound_counts_as?: string
          outbound_is_final?: boolean
          outbound_state?: string
          return_counts_as?: string
          return_is_final?: boolean
          return_state?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          counts_as_collected_outbound?: boolean
          courier_status?: string
          is_return_collected?: boolean
          is_return_in_transit?: boolean
          label_en?: string | null
          label_ka?: string | null
          needs_review?: boolean
          outbound_counts_as?: string
          outbound_is_final?: boolean
          outbound_state?: string
          return_counts_as?: string
          return_is_final?: boolean
          return_state?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      courier_zone_codes: {
        Row: {
          branch: string | null
          city_name: string
          created_at: string
          id: string
          zone_id: number
        }
        ComputedFields: never
        Insert: {
          branch?: string | null
          city_name: string
          created_at?: string
          id?: string
          zone_id: number
        }
        Update: {
          branch?: string | null
          city_name?: string
          created_at?: string
          id?: string
          zone_id?: number
        }
        Relationships: []
      }
      customer_feedback: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          kind: string
          operator: string | null
          order_id: string
          stars: number
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          kind?: string
          operator?: string | null
          order_id: string
          stars: number
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          kind?: string
          operator?: string | null
          order_id?: string
          stars?: number
        }
        Relationships: []
      }
      customer_requests: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          last_admin_update_at: string | null
          last_customer_reply_at: string | null
          order_id: string
          payload: NonNullable<Json>
          priority: boolean
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          sla_due_at: string | null
          staff_seen_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          last_admin_update_at?: string | null
          last_customer_reply_at?: string | null
          order_id: string
          payload?: NonNullable<Json>
          priority?: boolean
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          sla_due_at?: string | null
          staff_seen_at?: string | null
          status?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          last_admin_update_at?: string | null
          last_customer_reply_at?: string | null
          order_id?: string
          payload?: NonNullable<Json>
          priority?: boolean
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          sla_due_at?: string | null
          staff_seen_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboard_view_modifiers: {
        Row: {
          created_at: string
          hide_before_date: string | null
          id: string
          order_count_multiplier: number
          revenue_multiplier: number
          target_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hide_before_date?: string | null
          id?: string
          order_count_multiplier?: number
          revenue_multiplier?: number
          target_email: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          hide_before_date?: string | null
          id?: string
          order_count_multiplier?: number
          revenue_multiplier?: number
          target_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      duplicate_block_events: {
        Row: {
          blocked_at: string
          existing_order_id: string | null
          id: string
          phone_normalized: string | null
          sku: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string
          existing_order_id?: string | null
          id?: string
          phone_normalized?: string | null
          sku?: string | null
        }
        Update: {
          blocked_at?: string
          existing_order_id?: string | null
          id?: string
          phone_normalized?: string | null
          sku?: string | null
        }
        Relationships: []
      }
      export_batches: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string | null
          id: string
          order_count: number
          status: string
          template_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          id?: string
          order_count?: number
          status?: string
          template_name?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          id?: string
          order_count?: number
          status?: string
          template_name?: string | null
        }
        Relationships: []
      }
      export_rows: {
        Row: {
          batch_id: string
          created_at: string
          id: string
          order_id: string
          public_order_number: string | null
          snapshot_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          id?: string
          order_id: string
          public_order_number?: string | null
          snapshot_json?: NonNullable<Json>
        }
        Update: {
          batch_id?: string
          created_at?: string
          id?: string
          order_id?: string
          public_order_number?: string | null
          snapshot_json?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "export_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "export_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          page_path: string | null
          product_slug: string | null
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          page_path?: string | null
          product_slug?: string | null
          session_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          page_path?: string | null
          product_slug?: string | null
          session_id?: string | null
        }
        Relationships: []
      }
      grid_events: {
        Row: {
          created_at: string
          event_type: string
          grid_position: number | null
          grid_section: string | null
          hero_product_id: string | null
          id: string
          metadata: NonNullable<Json>
          product_id: string | null
          scroll_depth: number | null
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          grid_position?: number | null
          grid_section?: string | null
          hero_product_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          product_id?: string | null
          scroll_depth?: number | null
          session_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          grid_position?: number | null
          grid_section?: string | null
          hero_product_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          product_id?: string | null
          scroll_depth?: number | null
          session_id?: string | null
        }
        Relationships: []
      }
      idempotency_keys: {
        Row: {
          action_type: string
          created_at: string
          entity_id: string
          idempotency_key: string
          result_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          entity_id: string
          idempotency_key: string
          result_json?: NonNullable<Json>
        }
        Update: {
          action_type?: string
          created_at?: string
          entity_id?: string
          idempotency_key?: string
          result_json?: NonNullable<Json>
        }
        Relationships: []
      }
      import_batches: {
        Row: {
          applied_at: string | null
          created_at: string
          created_by: string | null
          errors: number
          file_name: string | null
          id: string
          matched: number
          status: string
          store: string | null
          total_rows: number
          unmatched: number
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          created_at?: string
          created_by?: string | null
          errors?: number
          file_name?: string | null
          id?: string
          matched?: number
          status?: string
          store?: string | null
          total_rows?: number
          unmatched?: number
        }
        Update: {
          applied_at?: string | null
          created_at?: string
          created_by?: string | null
          errors?: number
          file_name?: string | null
          id?: string
          matched?: number
          status?: string
          store?: string | null
          total_rows?: number
          unmatched?: number
        }
        Relationships: []
      }
      import_calculations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          inputs: NonNullable<Json>
          name: string
          notes: string | null
          product_id: string | null
          product_sku: string | null
          results: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          inputs?: NonNullable<Json>
          name?: string
          notes?: string | null
          product_id?: string | null
          product_sku?: string | null
          results?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          inputs?: NonNullable<Json>
          name?: string
          notes?: string | null
          product_id?: string | null
          product_sku?: string | null
          results?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      import_staging_rows: {
        Row: {
          applied: boolean
          applied_at: string | null
          batch_id: string
          created_at: string
          error_message: string | null
          id: string
          match_status: string
          matched_order_id: string | null
          matched_order_number: string | null
          order_ref: string | null
          raw_json: NonNullable<Json>
          row_number: number
          tracking_number: string | null
        }
        ComputedFields: never
        Insert: {
          applied?: boolean
          applied_at?: string | null
          batch_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          match_status?: string
          matched_order_id?: string | null
          matched_order_number?: string | null
          order_ref?: string | null
          raw_json?: NonNullable<Json>
          row_number: number
          tracking_number?: string | null
        }
        Update: {
          applied?: boolean
          applied_at?: string | null
          batch_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          match_status?: string
          matched_order_id?: string | null
          matched_order_number?: string | null
          order_ref?: string | null
          raw_json?: NonNullable<Json>
          row_number?: number
          tracking_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_staging_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_job_secrets: {
        Row: {
          created_at: string
          name: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          value?: string
        }
        Update: {
          created_at?: string
          name?: string
          value?: string
        }
        Relationships: []
      }
      ip_geo_log: {
        Row: {
          city_match: boolean | null
          created_at: string
          error_message: string | null
          final_city: string | null
          geo_city: string | null
          geo_city_ka: string | null
          geo_country: string | null
          geo_region: string | null
          id: string
          ip: string | null
          is_mobile: boolean | null
          isp_org: string | null
          lookup_status: string
          order_id: string
          provider: string | null
          resolved_at: string | null
          was_under_review: boolean
        }
        ComputedFields: never
        Insert: {
          city_match?: boolean | null
          created_at?: string
          error_message?: string | null
          final_city?: string | null
          geo_city?: string | null
          geo_city_ka?: string | null
          geo_country?: string | null
          geo_region?: string | null
          id?: string
          ip?: string | null
          is_mobile?: boolean | null
          isp_org?: string | null
          lookup_status?: string
          order_id: string
          provider?: string | null
          resolved_at?: string | null
          was_under_review?: boolean
        }
        Update: {
          city_match?: boolean | null
          created_at?: string
          error_message?: string | null
          final_city?: string | null
          geo_city?: string | null
          geo_city_ka?: string | null
          geo_country?: string | null
          geo_region?: string | null
          id?: string
          ip?: string | null
          is_mobile?: boolean | null
          isp_org?: string | null
          lookup_status?: string
          order_id?: string
          provider?: string | null
          resolved_at?: string | null
          was_under_review?: boolean
        }
        Relationships: []
      }
      meta_ad_product_map: {
        Row: {
          ad_id: string
          ad_name: string | null
          product_sku: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id: string
          ad_name?: string | null
          product_sku: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ad_id?: string
          ad_name?: string | null
          product_sku?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      meta_adset_caps: {
        Row: {
          activated_at: string | null
          adset_id: string
          adset_name: string
          cap_qty: number
          count_from: string
          is_enabled: boolean
          last_checked_at: string | null
          last_error: string | null
          last_qty: number | null
          paused_at: string | null
          sku: string
          start_at: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          adset_id: string
          adset_name: string
          cap_qty: number
          count_from: string
          is_enabled?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          last_qty?: number | null
          paused_at?: string | null
          sku: string
          start_at?: string | null
        }
        Update: {
          activated_at?: string | null
          adset_id?: string
          adset_name?: string
          cap_qty?: number
          count_from?: string
          is_enabled?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          last_qty?: number | null
          paused_at?: string | null
          sku?: string
          start_at?: string | null
        }
        Relationships: []
      }
      meta_billing_alerts: {
        Row: {
          ad_account_id: string
          last_balance_usd: number | null
          last_checked_at: string | null
          last_error: string | null
          last_milestone: number | null
          phone: string | null
          threshold_usd: number
        }
        ComputedFields: never
        Insert: {
          ad_account_id: string
          last_balance_usd?: number | null
          last_checked_at?: string | null
          last_error?: string | null
          last_milestone?: number | null
          phone?: string | null
          threshold_usd: number
        }
        Update: {
          ad_account_id?: string
          last_balance_usd?: number | null
          last_checked_at?: string | null
          last_error?: string | null
          last_milestone?: number | null
          phone?: string | null
          threshold_usd?: number
        }
        Relationships: []
      }
      onway_api_log: {
        Row: {
          created_at: string
          created_by: string | null
          endpoint: string
          error_message: string | null
          http_status: number | null
          id: string
          order_id: string | null
          parsed_tracking: string | null
          request_masked: NonNullable<Json>
          response_raw: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          endpoint: string
          error_message?: string | null
          http_status?: number | null
          id?: string
          order_id?: string | null
          parsed_tracking?: string | null
          request_masked?: NonNullable<Json>
          response_raw?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          endpoint?: string
          error_message?: string | null
          http_status?: number | null
          id?: string
          order_id?: string | null
          parsed_tracking?: string | null
          request_masked?: NonNullable<Json>
          response_raw?: string | null
        }
        Relationships: []
      }
      onway_comment_ai_cache: {
        Row: {
          comment_hash: string
          confidence: number
          created_at: string
          reason: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          comment_hash: string
          confidence: number
          created_at?: string
          reason: string
          summary?: string | null
        }
        Update: {
          comment_hash?: string
          confidence?: number
          created_at?: string
          reason?: string
          summary?: string | null
        }
        Relationships: []
      }
      onway_label_data: {
        Row: {
          box_count: number
          box_index: number
          fetched_at: string
          id: string
          order_id: string
          payload: NonNullable<Json>
          tracking: string
        }
        ComputedFields: never
        Insert: {
          box_count?: number
          box_index?: number
          fetched_at?: string
          id?: string
          order_id: string
          payload: NonNullable<Json>
          tracking: string
        }
        Update: {
          box_count?: number
          box_index?: number
          fetched_at?: string
          id?: string
          order_id?: string
          payload?: NonNullable<Json>
          tracking?: string
        }
        Relationships: [
          {
            foreignKeyName: "onway_label_data_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      onway_label_fetches: {
        Row: {
          error: string | null
          fetched_at: string
          http_status: number | null
          id: string
          order_count: number
          raw: string | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          fetched_at?: string
          http_status?: number | null
          id?: string
          order_count?: number
          raw?: string | null
        }
        Update: {
          error?: string | null
          fetched_at?: string
          http_status?: number | null
          id?: string
          order_count?: number
          raw?: string | null
        }
        Relationships: []
      }
      onway_order_reviews: {
        Row: {
          decision: string
          order_id: string
          retry_permitted: boolean
          reviewed_at: string
          reviewed_by: string
          reviewed_version: number
        }
        ComputedFields: never
        Insert: {
          decision: string
          order_id: string
          retry_permitted?: boolean
          reviewed_at?: string
          reviewed_by: string
          reviewed_version: number
        }
        Update: {
          decision?: string
          order_id?: string
          retry_permitted?: boolean
          reviewed_at?: string
          reviewed_by?: string
          reviewed_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "onway_order_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      onway_region_aliases: {
        Row: {
          alias: string
          refreshed_at: string
          region_id: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          refreshed_at?: string
          region_id: string
        }
        Update: {
          alias?: string
          refreshed_at?: string
          region_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onway_region_aliases_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "onway_regions"
            referencedColumns: ["id"]
          },
        ]
      }
      onway_regions: {
        Row: {
          active: boolean
          fields: NonNullable<Json>
          id: string
          name: string
          refreshed_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          fields?: NonNullable<Json>
          id: string
          name: string
          refreshed_at?: string
        }
        Update: {
          active?: boolean
          fields?: NonNullable<Json>
          id?: string
          name?: string
          refreshed_at?: string
        }
        Relationships: []
      }
      onway_review_events: {
        Row: {
          actor: string
          created_at: string
          decision: string
          id: string
          order_id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          decision: string
          id?: string
          order_id: string
          payload?: NonNullable<Json>
        }
        Update: {
          actor?: string
          created_at?: string
          decision?: string
          id?: string
          order_id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "onway_review_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      onway_status_events: {
        Row: {
          ai_confidence: number | null
          ai_reason: string | null
          ai_summary: string | null
          comment: string | null
          created_at: string
          dedupe_key: string
          event_time: string | null
          id: string
          image: string | null
          order_id: string | null
          planned_date: string | null
          reason: string | null
          status_id: string | null
          status_name: string | null
          tracking: string
        }
        ComputedFields: never
        Insert: {
          ai_confidence?: number | null
          ai_reason?: string | null
          ai_summary?: string | null
          comment?: string | null
          created_at?: string
          dedupe_key: string
          event_time?: string | null
          id?: string
          image?: string | null
          order_id?: string | null
          planned_date?: string | null
          reason?: string | null
          status_id?: string | null
          status_name?: string | null
          tracking: string
        }
        Update: {
          ai_confidence?: number | null
          ai_reason?: string | null
          ai_summary?: string | null
          comment?: string | null
          created_at?: string
          dedupe_key?: string
          event_time?: string | null
          id?: string
          image?: string | null
          order_id?: string | null
          planned_date?: string | null
          reason?: string | null
          status_id?: string | null
          status_name?: string | null
          tracking?: string
        }
        Relationships: []
      }
      onway_status_map: {
        Row: {
          action: string
          first_seen_at: string | null
          last_seen_at: string | null
          seen_count: number
          status_id: string
          status_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          first_seen_at?: string | null
          last_seen_at?: string | null
          seen_count?: number
          status_id: string
          status_name?: string | null
          updated_at?: string
        }
        Update: {
          action?: string
          first_seen_at?: string | null
          last_seen_at?: string | null
          seen_count?: number
          status_id?: string
          status_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      onway_webhook_log: {
        Row: {
          body_json: Json | null
          body_raw: string | null
          headers: NonNullable<Json>
          id: string
          match_status: string | null
          method: string
          order_id: string | null
          processed_at: string | null
          query: NonNullable<Json>
          received_at: string
          source_ip: string | null
        }
        ComputedFields: never
        Insert: {
          body_json?: Json | null
          body_raw?: string | null
          headers?: NonNullable<Json>
          id?: string
          match_status?: string | null
          method: string
          order_id?: string | null
          processed_at?: string | null
          query?: NonNullable<Json>
          received_at?: string
          source_ip?: string | null
        }
        Update: {
          body_json?: Json | null
          body_raw?: string | null
          headers?: NonNullable<Json>
          id?: string
          match_status?: string | null
          method?: string
          order_id?: string | null
          processed_at?: string | null
          query?: NonNullable<Json>
          received_at?: string
          source_ip?: string | null
        }
        Relationships: []
      }
      operator_order_sessions: {
        Row: {
          actions_count: number
          active_duration_seconds: number | null
          capped_duration_seconds: number | null
          created_at: string
          end_reason: string | null
          had_meaningful_action: boolean
          id: string
          meta: NonNullable<Json>
          operator: string
          order_id: string
          outcome: string | null
          raw_duration_seconds: number | null
          session_ended_at: string | null
          session_started_at: string
          updated_at: string
          was_abandoned: boolean
        }
        ComputedFields: never
        Insert: {
          actions_count?: number
          active_duration_seconds?: number | null
          capped_duration_seconds?: number | null
          created_at?: string
          end_reason?: string | null
          had_meaningful_action?: boolean
          id?: string
          meta?: NonNullable<Json>
          operator: string
          order_id: string
          outcome?: string | null
          raw_duration_seconds?: number | null
          session_ended_at?: string | null
          session_started_at?: string
          updated_at?: string
          was_abandoned?: boolean
        }
        Update: {
          actions_count?: number
          active_duration_seconds?: number | null
          capped_duration_seconds?: number | null
          created_at?: string
          end_reason?: string | null
          had_meaningful_action?: boolean
          id?: string
          meta?: NonNullable<Json>
          operator?: string
          order_id?: string
          outcome?: string | null
          raw_duration_seconds?: number | null
          session_ended_at?: string | null
          session_started_at?: string
          updated_at?: string
          was_abandoned?: boolean
        }
        Relationships: []
      }
      operator_shifts: {
        Row: {
          auto_ended: boolean
          ended_at: string | null
          id: string
          operator: string
          paused: boolean
          started_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_ended?: boolean
          ended_at?: string | null
          id?: string
          operator: string
          paused?: boolean
          started_at?: string
          updated_at?: string
        }
        Update: {
          auto_ended?: boolean
          ended_at?: string | null
          id?: string
          operator?: string
          paused?: boolean
          started_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_events: {
        Row: {
          actor: string
          created_at: string
          event_type: string
          id: string
          order_id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor?: string
          created_at?: string
          event_type?: string
          id?: string
          order_id: string
          payload?: NonNullable<Json>
        }
        Update: {
          actor?: string
          created_at?: string
          event_type?: string
          id?: string
          order_id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          collection: string | null
          created_at: string
          icon_url: string | null
          id: string
          image_url: string
          is_gift: boolean
          line_total: number
          order_id: string
          product_id: string
          quantity: number
          sku: string
          tags: string[]
          title: string
          unit_price: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          collection?: string | null
          created_at?: string
          icon_url?: string | null
          id?: string
          image_url?: string
          is_gift?: boolean
          line_total?: number
          order_id: string
          product_id?: string
          quantity?: number
          sku?: string
          tags?: string[]
          title?: string
          unit_price?: number
          variant_id?: string | null
        }
        Update: {
          collection?: string | null
          created_at?: string
          icon_url?: string | null
          id?: string
          image_url?: string
          is_gift?: boolean
          line_total?: number
          order_id?: string
          product_id?: string
          quantity?: number
          sku?: string
          tags?: string[]
          title?: string
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_added_at: string | null
          address_line1: string
          address_line2: string | null
          address_status: string
          assigned_to: string | null
          auto_confirm_reason: string | null
          auto_confirmed: boolean | null
          batch_id: string | null
          call_attempt_count: number
          call_attempt_history: NonNullable<Json>
          call_outcome: string | null
          call_outcome_updated_at: string | null
          call_outcome_updated_by: string | null
          canceled_after_attempts: boolean
          channel: string
          city: string
          cookie_id_hash: string | null
          courier_import_batch_id: string | null
          courier_label_date: string | null
          courier_label_text: string | null
          courier_name: string | null
          courier_status: string | null
          courier_zone_id: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string
          customer_phone: string
          discount_total: number
          final_cancel_note: string | null
          final_cancel_reason: string | null
          id: string
          internal_note: string | null
          ip_address: string | null
          is_confirmed: boolean
          is_fulfilled: boolean
          is_return: boolean
          is_tbilisi: boolean
          last_call_attempt_at: string | null
          last_call_attempt_by: string | null
          merged_child_order_ids: string[] | null
          merged_into_order_id: string | null
          next_call_after: string | null
          normalization_confidence: number | null
          normalization_notes: string | null
          normalized_address: string | null
          normalized_city: string | null
          notes_customer: string | null
          onway_api_status: string | null
          onway_error_text: string | null
          onway_last_status: string | null
          onway_last_status_at: string | null
          onway_planned_date: string | null
          onway_problem_at: string | null
          onway_problem_comment: string | null
          onway_problem_image: string | null
          onway_problem_reason: string | null
          onway_problem_resolved_at: string | null
          onway_problem_status: string | null
          onway_problem_summary: string | null
          onway_sent_at: string | null
          onway_tracking: string | null
          operator_review_status: string | null
          operator_viewed_at: string | null
          operator_viewed_by: string | null
          original_order_id: string | null
          packed_at: string | null
          packed_by: string | null
          packing_status: string
          packing_wave_id: string | null
          payment_method: string
          phone_last9: string | null
          promo: string | null
          public_order_number: string
          queue_extra_attempts: number | null
          queue_last_touched_by: string | null
          queue_locked_by: string | null
          queue_locked_until: string | null
          raw_address: string | null
          raw_city: string | null
          region: string
          released_at: string | null
          return_reason: string | null
          review_required: boolean
          risk_level: string
          risk_reasons: string[]
          risk_score: number
          shipping_fee: number
          shopify_order_id: string | null
          skipped_address: boolean
          source: string
          status: string
          subtotal: number
          support_hold: boolean
          tags: string[]
          total: number
          tracking_first_seen_at: string | null
          tracking_last_seen_at: string | null
          tracking_number: string | null
          tracking_token: string | null
          tracking_url: string | null
          tracking_view_count: number
          updated_at: string
          user_agent: string | null
          version: number
          call_queue_is_open: boolean | null
        }
        ComputedFields: "call_queue_is_open"
        Insert: {
          address_added_at?: string | null
          address_line1?: string
          address_line2?: string | null
          address_status?: string
          assigned_to?: string | null
          auto_confirm_reason?: string | null
          auto_confirmed?: boolean | null
          batch_id?: string | null
          call_attempt_count?: number
          call_attempt_history?: NonNullable<Json>
          call_outcome?: string | null
          call_outcome_updated_at?: string | null
          call_outcome_updated_by?: string | null
          canceled_after_attempts?: boolean
          channel?: string
          city?: string
          cookie_id_hash?: string | null
          courier_import_batch_id?: string | null
          courier_label_date?: string | null
          courier_label_text?: string | null
          courier_name?: string | null
          courier_status?: string | null
          courier_zone_id?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name: string
          customer_phone: string
          discount_total?: number
          final_cancel_note?: string | null
          final_cancel_reason?: string | null
          id?: string
          internal_note?: string | null
          ip_address?: string | null
          is_confirmed?: boolean
          is_fulfilled?: boolean
          is_return?: boolean
          is_tbilisi?: boolean
          last_call_attempt_at?: string | null
          last_call_attempt_by?: string | null
          merged_child_order_ids?: string[] | null
          merged_into_order_id?: string | null
          next_call_after?: string | null
          normalization_confidence?: number | null
          normalization_notes?: string | null
          normalized_address?: string | null
          normalized_city?: string | null
          notes_customer?: string | null
          onway_api_status?: string | null
          onway_error_text?: string | null
          onway_last_status?: string | null
          onway_last_status_at?: string | null
          onway_planned_date?: string | null
          onway_problem_at?: string | null
          onway_problem_comment?: string | null
          onway_problem_image?: string | null
          onway_problem_reason?: string | null
          onway_problem_resolved_at?: string | null
          onway_problem_status?: string | null
          onway_problem_summary?: string | null
          onway_sent_at?: string | null
          onway_tracking?: string | null
          operator_review_status?: string | null
          operator_viewed_at?: string | null
          operator_viewed_by?: string | null
          original_order_id?: string | null
          packed_at?: string | null
          packed_by?: string | null
          packing_status?: string
          packing_wave_id?: string | null
          payment_method?: string
          phone_last9?: never
          promo?: string | null
          public_order_number: string
          queue_extra_attempts?: number | null
          queue_last_touched_by?: string | null
          queue_locked_by?: string | null
          queue_locked_until?: string | null
          raw_address?: string | null
          raw_city?: string | null
          region?: string
          released_at?: string | null
          return_reason?: string | null
          review_required?: boolean
          risk_level?: string
          risk_reasons?: string[]
          risk_score?: number
          shipping_fee?: number
          shopify_order_id?: string | null
          skipped_address?: boolean
          source?: string
          status?: string
          subtotal?: number
          support_hold?: boolean
          tags?: string[]
          total?: number
          tracking_first_seen_at?: string | null
          tracking_last_seen_at?: string | null
          tracking_number?: string | null
          tracking_token?: string | null
          tracking_url?: string | null
          tracking_view_count?: number
          updated_at?: string
          user_agent?: string | null
          version?: number
        }
        Update: {
          address_added_at?: string | null
          address_line1?: string
          address_line2?: string | null
          address_status?: string
          assigned_to?: string | null
          auto_confirm_reason?: string | null
          auto_confirmed?: boolean | null
          batch_id?: string | null
          call_attempt_count?: number
          call_attempt_history?: NonNullable<Json>
          call_outcome?: string | null
          call_outcome_updated_at?: string | null
          call_outcome_updated_by?: string | null
          canceled_after_attempts?: boolean
          channel?: string
          city?: string
          cookie_id_hash?: string | null
          courier_import_batch_id?: string | null
          courier_label_date?: string | null
          courier_label_text?: string | null
          courier_name?: string | null
          courier_status?: string | null
          courier_zone_id?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string
          discount_total?: number
          final_cancel_note?: string | null
          final_cancel_reason?: string | null
          id?: string
          internal_note?: string | null
          ip_address?: string | null
          is_confirmed?: boolean
          is_fulfilled?: boolean
          is_return?: boolean
          is_tbilisi?: boolean
          last_call_attempt_at?: string | null
          last_call_attempt_by?: string | null
          merged_child_order_ids?: string[] | null
          merged_into_order_id?: string | null
          next_call_after?: string | null
          normalization_confidence?: number | null
          normalization_notes?: string | null
          normalized_address?: string | null
          normalized_city?: string | null
          notes_customer?: string | null
          onway_api_status?: string | null
          onway_error_text?: string | null
          onway_last_status?: string | null
          onway_last_status_at?: string | null
          onway_planned_date?: string | null
          onway_problem_at?: string | null
          onway_problem_comment?: string | null
          onway_problem_image?: string | null
          onway_problem_reason?: string | null
          onway_problem_resolved_at?: string | null
          onway_problem_status?: string | null
          onway_problem_summary?: string | null
          onway_sent_at?: string | null
          onway_tracking?: string | null
          operator_review_status?: string | null
          operator_viewed_at?: string | null
          operator_viewed_by?: string | null
          original_order_id?: string | null
          packed_at?: string | null
          packed_by?: string | null
          packing_status?: string
          packing_wave_id?: string | null
          payment_method?: string
          phone_last9?: never
          promo?: string | null
          public_order_number?: string
          queue_extra_attempts?: number | null
          queue_last_touched_by?: string | null
          queue_locked_by?: string | null
          queue_locked_until?: string | null
          raw_address?: string | null
          raw_city?: string | null
          region?: string
          released_at?: string | null
          return_reason?: string | null
          review_required?: boolean
          risk_level?: string
          risk_reasons?: string[]
          risk_score?: number
          shipping_fee?: number
          shopify_order_id?: string | null
          skipped_address?: boolean
          source?: string
          status?: string
          subtotal?: number
          support_hold?: boolean
          tags?: string[]
          total?: number
          tracking_first_seen_at?: string | null
          tracking_last_seen_at?: string | null
          tracking_number?: string | null
          tracking_token?: string | null
          tracking_url?: string | null
          tracking_view_count?: number
          updated_at?: string
          user_agent?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_courier_import_batch_id_fkey"
            columns: ["courier_import_batch_id"]
            isOneToOne: false
            referencedRelation: "courier_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_original_order_id_fkey"
            columns: ["original_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_packing_wave_id_fkey"
            columns: ["packing_wave_id"]
            isOneToOne: false
            referencedRelation: "packing_waves"
            referencedColumns: ["id"]
          },
        ]
      }
      packing_run_slots: {
        Row: {
          created_at: string
          id: string
          issue_note: string | null
          issue_type: string | null
          order_id: string
          packed_at: string | null
          packed_by: string | null
          packing_status: string
          run_id: string
          slot_number: number
          tracking_number_snapshot: string | null
          wave_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          issue_note?: string | null
          issue_type?: string | null
          order_id: string
          packed_at?: string | null
          packed_by?: string | null
          packing_status?: string
          run_id: string
          slot_number: number
          tracking_number_snapshot?: string | null
          wave_id: string
        }
        Update: {
          created_at?: string
          id?: string
          issue_note?: string | null
          issue_type?: string | null
          order_id?: string
          packed_at?: string | null
          packed_by?: string | null
          packing_status?: string
          run_id?: string
          slot_number?: number
          tracking_number_snapshot?: string | null
          wave_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "packing_run_slots_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packing_run_slots_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "packing_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packing_run_slots_wave_id_fkey"
            columns: ["wave_id"]
            isOneToOne: false
            referencedRelation: "packing_waves"
            referencedColumns: ["id"]
          },
        ]
      }
      packing_runs: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          id: string
          run_number: number
          slot_count: number
          status: string
          wave_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          run_number: number
          slot_count: number
          status?: string
          wave_id: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          run_number?: number
          slot_count?: number
          status?: string
          wave_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "packing_runs_wave_id_fkey"
            columns: ["wave_id"]
            isOneToOne: false
            referencedRelation: "packing_waves"
            referencedColumns: ["id"]
          },
        ]
      }
      packing_wave_orders: {
        Row: {
          classification: string
          created_at: string
          id: string
          issue_note: string | null
          issue_type: string | null
          order_id: string
          packed_at: string | null
          packed_by: string | null
          packing_status: string
          primary_sku: string | null
          sku_count: number
          total_qty: number
          wave_id: string
        }
        ComputedFields: never
        Insert: {
          classification: string
          created_at?: string
          id?: string
          issue_note?: string | null
          issue_type?: string | null
          order_id: string
          packed_at?: string | null
          packed_by?: string | null
          packing_status?: string
          primary_sku?: string | null
          sku_count?: number
          total_qty?: number
          wave_id: string
        }
        Update: {
          classification?: string
          created_at?: string
          id?: string
          issue_note?: string | null
          issue_type?: string | null
          order_id?: string
          packed_at?: string | null
          packed_by?: string | null
          packing_status?: string
          primary_sku?: string | null
          sku_count?: number
          total_qty?: number
          wave_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "packing_wave_orders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packing_wave_orders_wave_id_fkey"
            columns: ["wave_id"]
            isOneToOne: false
            referencedRelation: "packing_waves"
            referencedColumns: ["id"]
          },
        ]
      }
      packing_waves: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          export_filename: string | null
          exported_at: string | null
          exported_by: string | null
          exported_order_count: number
          id: string
          name: string | null
          notes: string | null
          status: string
          stickers_printed_at: string | null
          stickers_printed_by: string | null
          tracking_imported_at: string | null
          tracking_imported_by: string | null
          updated_at: string
          wave_number: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          export_filename?: string | null
          exported_at?: string | null
          exported_by?: string | null
          exported_order_count?: number
          id?: string
          name?: string | null
          notes?: string | null
          status?: string
          stickers_printed_at?: string | null
          stickers_printed_by?: string | null
          tracking_imported_at?: string | null
          tracking_imported_by?: string | null
          updated_at?: string
          wave_number?: number
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          export_filename?: string | null
          exported_at?: string | null
          exported_by?: string | null
          exported_order_count?: number
          id?: string
          name?: string | null
          notes?: string | null
          status?: string
          stickers_printed_at?: string | null
          stickers_printed_by?: string | null
          tracking_imported_at?: string | null
          tracking_imported_by?: string | null
          updated_at?: string
          wave_number?: number
        }
        Relationships: []
      }
      presentation_settings: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          revenue_multiplier: number
          target_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          revenue_multiplier?: number
          target_email: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          revenue_multiplier?: number
          target_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          category: string
          confidence: number | null
          created_at: string
          id: string
          is_primary: boolean
          product_id: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          confidence?: number | null
          created_at?: string
          id?: string
          is_primary?: boolean
          product_id: string
          source?: string
          updated_at?: string
        }
        Update: {
          category?: string
          confidence?: number | null
          created_at?: string
          id?: string
          is_primary?: boolean
          product_id?: string
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_landing_config: {
        Row: {
          created_at: string
          id: string
          landing_bypass_min_cart: boolean
          landing_config: Json | null
          landing_upsell_enabled: boolean | null
          landing_use_cod_modal: boolean
          landing_variant: string
          offer_1plus1_enabled: boolean
          offer_timer_minutes: number
          product_handle: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          landing_bypass_min_cart?: boolean
          landing_config?: Json | null
          landing_upsell_enabled?: boolean | null
          landing_use_cod_modal?: boolean
          landing_variant?: string
          offer_1plus1_enabled?: boolean
          offer_timer_minutes?: number
          product_handle: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          landing_bypass_min_cart?: boolean
          landing_config?: Json | null
          landing_upsell_enabled?: boolean | null
          landing_use_cod_modal?: boolean
          landing_variant?: string
          offer_1plus1_enabled?: boolean
          offer_timer_minutes?: number
          product_handle?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_review_requests: {
        Row: {
          consumed_at: string | null
          created_at: string
          id: string
          order_id: string
          product_id: string | null
          product_sku: string
          sent_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          id?: string
          order_id: string
          product_id?: string | null
          product_sku?: string
          sent_at?: string | null
          token?: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string | null
          product_sku?: string
          sent_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_review_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          city: string
          created_at: string
          created_by: string | null
          customer_display_name: string
          id: string
          is_visible: boolean
          order_id: string | null
          photo_urls: NonNullable<Json>
          product_id: string | null
          product_sku: string
          rating: number
          review_channel:
            | Database["public"]["Enums"]["product_review_channel"]
            | null
          review_date: string
          sort_order: number
          source: string
          status: string
          text: string
        }
        ComputedFields: never
        Insert: {
          city?: string
          created_at?: string
          created_by?: string | null
          customer_display_name: string
          id?: string
          is_visible?: boolean
          order_id?: string | null
          photo_urls?: NonNullable<Json>
          product_id?: string | null
          product_sku: string
          rating: number
          review_channel?:
            | Database["public"]["Enums"]["product_review_channel"]
            | null
          review_date?: string
          sort_order?: number
          source: string
          status?: string
          text?: string
        }
        Update: {
          city?: string
          created_at?: string
          created_by?: string | null
          customer_display_name?: string
          id?: string
          is_visible?: boolean
          order_id?: string | null
          photo_urls?: NonNullable<Json>
          product_id?: string | null
          product_sku?: string
          rating?: number
          review_channel?:
            | Database["public"]["Enums"]["product_review_channel"]
            | null
          review_date?: string
          sort_order?: number
          source?: string
          status?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_product_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_scan_history: {
        Row: {
          actor: string | null
          applied_as_reference: boolean
          applied_at: string | null
          candidates: Json | null
          confidence: number | null
          confirmed_product_id: string | null
          corrected_sku: string | null
          created_at: string
          id: string
          matched_product_id: string | null
          notes: string | null
          photo_url: string
          position: string | null
          primary_features_compared: string | null
          primary_reasoning: string | null
          status: string
          typed_sku: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          applied_as_reference?: boolean
          applied_at?: string | null
          candidates?: Json | null
          confidence?: number | null
          confirmed_product_id?: string | null
          corrected_sku?: string | null
          created_at?: string
          id?: string
          matched_product_id?: string | null
          notes?: string | null
          photo_url: string
          position?: string | null
          primary_features_compared?: string | null
          primary_reasoning?: string | null
          status?: string
          typed_sku?: string | null
        }
        Update: {
          actor?: string | null
          applied_as_reference?: boolean
          applied_at?: string | null
          candidates?: Json | null
          confidence?: number | null
          confirmed_product_id?: string | null
          corrected_sku?: string | null
          created_at?: string
          id?: string
          matched_product_id?: string | null
          notes?: string | null
          photo_url?: string
          position?: string | null
          primary_features_compared?: string | null
          primary_reasoning?: string | null
          status?: string
          typed_sku?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_scan_history_confirmed_product_id_fkey"
            columns: ["confirmed_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_scan_history_matched_product_id_fkey"
            columns: ["matched_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stats: {
        Row: {
          add_to_cart_count: number
          id: string
          last_30d_score: number
          product_id: string
          purchase_count: number
          score: number
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          add_to_cart_count?: number
          id?: string
          last_30d_score?: number
          product_id: string
          purchase_count?: number
          score?: number
          updated_at?: string
          view_count?: number
        }
        Update: {
          add_to_cart_count?: number
          id?: string
          last_30d_score?: number
          product_id?: string
          purchase_count?: number
          score?: number
          updated_at?: string
          view_count?: number
        }
        Relationships: []
      }
      product_stock_overrides: {
        Row: {
          available: boolean
          product_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          product_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          available?: boolean
          product_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          available: boolean
          bin_location: string | null
          category: string
          compare_at_price: number | null
          created_at: string
          description: string
          fingerprint_generated_at: string | null
          handle: string
          id: string
          image: string
          images: NonNullable<Json>
          is_priority_impulse: boolean
          is_verified: boolean
          previous_sku: string | null
          price: number
          sku: string
          sku_locked: boolean
          sku_reassigned: boolean
          sku_reassigned_at: string | null
          sms_name: string | null
          stock_quantity: number
          synced_at: string
          tags: string[]
          title: string
          vendor: string
          visual_fingerprint: string | null
          warehouse: string | null
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          bin_location?: string | null
          category?: string
          compare_at_price?: number | null
          created_at?: string
          description?: string
          fingerprint_generated_at?: string | null
          handle?: string
          id: string
          image?: string
          images?: NonNullable<Json>
          is_priority_impulse?: boolean
          is_verified?: boolean
          previous_sku?: string | null
          price?: number
          sku?: string
          sku_locked?: boolean
          sku_reassigned?: boolean
          sku_reassigned_at?: string | null
          sms_name?: string | null
          stock_quantity?: number
          synced_at?: string
          tags?: string[]
          title?: string
          vendor?: string
          visual_fingerprint?: string | null
          warehouse?: string | null
        }
        Update: {
          available?: boolean
          bin_location?: string | null
          category?: string
          compare_at_price?: number | null
          created_at?: string
          description?: string
          fingerprint_generated_at?: string | null
          handle?: string
          id?: string
          image?: string
          images?: NonNullable<Json>
          is_priority_impulse?: boolean
          is_verified?: boolean
          previous_sku?: string | null
          price?: number
          sku?: string
          sku_locked?: boolean
          sku_reassigned?: boolean
          sku_reassigned_at?: string | null
          sms_name?: string | null
          stock_quantity?: number
          synced_at?: string
          tags?: string[]
          title?: string
          vendor?: string
          visual_fingerprint?: string | null
          warehouse?: string | null
        }
        Relationships: []
      }
      products_sku_backup_20260807: {
        Row: {
          backed_up_at: string | null
          bin_location: string | null
          id: string | null
          sku: string | null
          sku_locked: boolean | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          bin_location?: string | null
          id?: string | null
          sku?: string | null
          sku_locked?: boolean | null
          title?: string | null
        }
        Update: {
          backed_up_at?: string | null
          bin_location?: string | null
          id?: string | null
          sku?: string | null
          sku_locked?: boolean | null
          title?: string | null
        }
        Relationships: []
      }
      refund_requests: {
        Row: {
          amount: number | null
          approved_at: string | null
          approved_by: string | null
          bank_submitted_at: string | null
          created_at: string
          evidence: NonNullable<Json>
          evidence_required: boolean
          full_name: string | null
          iban: string | null
          id: string
          opened_at: string | null
          order_id: string
          phone: string | null
          refunded_at: string | null
          refunded_by: string | null
          request_id: string
          sent_at: string
          sent_by: string | null
          sms_error: string | null
          sms_status: string | null
          status: string
          submitted_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          bank_submitted_at?: string | null
          created_at?: string
          evidence?: NonNullable<Json>
          evidence_required?: boolean
          full_name?: string | null
          iban?: string | null
          id?: string
          opened_at?: string | null
          order_id: string
          phone?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          request_id: string
          sent_at?: string
          sent_by?: string | null
          sms_error?: string | null
          sms_status?: string | null
          status?: string
          submitted_at?: string | null
          token: string
        }
        Update: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          bank_submitted_at?: string | null
          created_at?: string
          evidence?: NonNullable<Json>
          evidence_required?: boolean
          full_name?: string | null
          iban?: string | null
          id?: string
          opened_at?: string | null
          order_id?: string
          phone?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          request_id?: string
          sent_at?: string
          sent_by?: string | null
          sms_error?: string | null
          sms_status?: string | null
          status?: string
          submitted_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      return_matches: {
        Row: {
          confidence_score: number
          created_at: string
          created_by: string | null
          id: string
          match_reason: string | null
          matched_by: string
          original_shipment_id: string
          return_shipment_id: string
        }
        ComputedFields: never
        Insert: {
          confidence_score?: number
          created_at?: string
          created_by?: string | null
          id?: string
          match_reason?: string | null
          matched_by?: string
          original_shipment_id: string
          return_shipment_id: string
        }
        Update: {
          confidence_score?: number
          created_at?: string
          created_by?: string | null
          id?: string
          match_reason?: string | null
          matched_by?: string
          original_shipment_id?: string
          return_shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_matches_original_shipment_id_fkey"
            columns: ["original_shipment_id"]
            isOneToOne: false
            referencedRelation: "courier_shipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_matches_return_shipment_id_fkey"
            columns: ["return_shipment_id"]
            isOneToOne: true
            referencedRelation: "courier_shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      scratch_leads: {
        Row: {
          created_at: string
          id: string
          is_test: boolean
          landing_slug: string | null
          note: string | null
          order_id: string | null
          phone: string
          promo: string
          sku: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_test?: boolean
          landing_slug?: string | null
          note?: string | null
          order_id?: string | null
          phone: string
          promo?: string
          sku?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_test?: boolean
          landing_slug?: string | null
          note?: string | null
          order_id?: string | null
          phone?: string
          promo?: string
          sku?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scratch_leads_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      sms_logs: {
        Row: {
          api_message: string | null
          attempts: number | null
          content: string | null
          created_at: string
          delivered_at: string | null
          delivery_status: string | null
          error_code: number | null
          id: string
          message_id: string | null
          order_number: string
          phone: string | null
          provider: string | null
          segments: number | null
          sender: string
          status: string
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          api_message?: string | null
          attempts?: number | null
          content?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string | null
          error_code?: number | null
          id?: string
          message_id?: string | null
          order_number: string
          phone?: string | null
          provider?: string | null
          segments?: number | null
          sender?: string
          status?: string
          type: string
          updated_at?: string | null
        }
        Update: {
          api_message?: string | null
          attempts?: number | null
          content?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string | null
          error_code?: number | null
          id?: string
          message_id?: string | null
          order_number?: string
          phone?: string | null
          provider?: string | null
          segments?: number | null
          sender?: string
          status?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      sms_queue: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          order_id: string
          order_number: string
          request_id: string | null
          send_after: string
          sent_at: string | null
          seq: number
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          order_id: string
          order_number: string
          request_id?: string | null
          send_after?: string
          sent_at?: string | null
          seq?: number
          status?: string
          type: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          order_id?: string
          order_number?: string
          request_id?: string | null
          send_after?: string
          sent_at?: string | null
          seq?: number
          status?: string
          type?: string
        }
        Relationships: []
      }
      stock_activity_log: {
        Row: {
          change_type: string
          changed_by: string | null
          changed_by_email: string | null
          comment: string | null
          created_at: string
          delta: number
          id: string
          new_value: number | null
          order_id: string | null
          previous_value: number | null
          product_id: string | null
        }
        ComputedFields: never
        Insert: {
          change_type: string
          changed_by?: string | null
          changed_by_email?: string | null
          comment?: string | null
          created_at?: string
          delta?: number
          id?: string
          new_value?: number | null
          order_id?: string | null
          previous_value?: number | null
          product_id?: string | null
        }
        Update: {
          change_type?: string
          changed_by?: string | null
          changed_by_email?: string | null
          comment?: string | null
          created_at?: string
          delta?: number
          id?: string
          new_value?: number | null
          order_id?: string | null
          previous_value?: number | null
          product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_activity_log_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stockout_attempts: {
        Row: {
          attempt_count: number
          blocked_reason: string | null
          created_at: string
          fbclid: string | null
          id: string
          ip_country: string | null
          landing_page_url: string | null
          last_attempt_at: string
          meta_ad_id: string | null
          meta_adset_id: string | null
          meta_campaign_id: string | null
          note: string | null
          phone_normalized: string | null
          phone_number: string | null
          product_handle: string | null
          product_id: string | null
          product_name: string | null
          quantity_attempted: number
          reviewed_at: string | null
          reviewed_by: string | null
          session_id: string | null
          sku: string | null
          source: string | null
          status: string
          stock_at_attempt: number | null
          stock_status_at_attempt: string | null
          user_agent: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          variant_id: string | null
          waitlist_requested: boolean
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          blocked_reason?: string | null
          created_at?: string
          fbclid?: string | null
          id?: string
          ip_country?: string | null
          landing_page_url?: string | null
          last_attempt_at?: string
          meta_ad_id?: string | null
          meta_adset_id?: string | null
          meta_campaign_id?: string | null
          note?: string | null
          phone_normalized?: string | null
          phone_number?: string | null
          product_handle?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity_attempted?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          session_id?: string | null
          sku?: string | null
          source?: string | null
          status?: string
          stock_at_attempt?: number | null
          stock_status_at_attempt?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          variant_id?: string | null
          waitlist_requested?: boolean
        }
        Update: {
          attempt_count?: number
          blocked_reason?: string | null
          created_at?: string
          fbclid?: string | null
          id?: string
          ip_country?: string | null
          landing_page_url?: string | null
          last_attempt_at?: string
          meta_ad_id?: string | null
          meta_adset_id?: string | null
          meta_campaign_id?: string | null
          note?: string | null
          phone_normalized?: string | null
          phone_number?: string | null
          product_handle?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity_attempted?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          session_id?: string | null
          sku?: string | null
          source?: string | null
          status?: string
          stock_at_attempt?: number | null
          stock_status_at_attempt?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          variant_id?: string | null
          waitlist_requested?: boolean
        }
        Relationships: []
      }
      support_ticket_messages: {
        Row: {
          author: string | null
          author_type: string
          body: string
          created_at: string
          id: string
          link_url: string | null
          notify_customer: boolean
          request_id: string
          status_set: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          author_type: string
          body: string
          created_at?: string
          id?: string
          link_url?: string | null
          notify_customer?: boolean
          request_id: string
          status_set?: string | null
          video_url?: string | null
        }
        Update: {
          author?: string | null
          author_type?: string
          body?: string
          created_at?: string
          id?: string
          link_url?: string | null
          notify_customer?: boolean
          request_id?: string
          status_set?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_settings: {
        Row: {
          ack_delay_min: number
          enabled: boolean
          followup_working_days: number
          id: number
          max_auto_sms: number
          min_gap_min: number
          quiet_from: string
          quiet_to: string
          sla_working_days: number
          sms_ack: string
          sms_followup: string
          sms_update: string
          tz: string
          updated_at: string
          updated_by: string | null
          working_days: number[]
        }
        ComputedFields: never
        Insert: {
          ack_delay_min?: number
          enabled?: boolean
          followup_working_days?: number
          id?: number
          max_auto_sms?: number
          min_gap_min?: number
          quiet_from?: string
          quiet_to?: string
          sla_working_days?: number
          sms_ack?: string
          sms_followup?: string
          sms_update?: string
          tz?: string
          updated_at?: string
          updated_by?: string | null
          working_days?: number[]
        }
        Update: {
          ack_delay_min?: number
          enabled?: boolean
          followup_working_days?: number
          id?: number
          max_auto_sms?: number
          min_gap_min?: number
          quiet_from?: string
          quiet_to?: string
          sla_working_days?: number
          sms_ack?: string
          sms_followup?: string
          sms_update?: string
          tz?: string
          updated_at?: string
          updated_by?: string | null
          working_days?: number[]
        }
        Relationships: []
      }
      system_events: {
        Row: {
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          error_message: string | null
          event_id: string
          event_type: string
          payload_json: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          error_message?: string | null
          event_id?: string
          event_type: string
          payload_json?: NonNullable<Json>
          status?: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          error_message?: string | null
          event_id?: string
          event_type?: string
          payload_json?: NonNullable<Json>
          status?: string
        }
        Relationships: []
      }
      telegram_stock_alerts: {
        Row: {
          alerted_at: string
          product_id: string
          sku: string
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string
          product_id: string
          sku: string
        }
        Update: {
          alerted_at?: string
          product_id?: string
          sku?: string
        }
        Relationships: []
      }
      tracking_rate_hits: {
        Row: {
          created_at: string
          id: number
          ip: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip: string
        }
        Update: {
          created_at?: string
          id?: never
          ip?: string
        }
        Relationships: []
      }
      unidentified_items: {
        Row: {
          actor: string | null
          created_at: string | null
          fingerprint_candidates: Json | null
          fingerprint_status: string | null
          id: string
          notes: string | null
          photo_url: string
          position: string | null
          reason: string
          resolution: string | null
          resolved_at: string | null
          resolved_product_id: string | null
          status: string
          typed_sku: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string | null
          fingerprint_candidates?: Json | null
          fingerprint_status?: string | null
          id?: string
          notes?: string | null
          photo_url: string
          position?: string | null
          reason?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_product_id?: string | null
          status?: string
          typed_sku: string
        }
        Update: {
          actor?: string | null
          created_at?: string | null
          fingerprint_candidates?: Json | null
          fingerprint_status?: string | null
          id?: string
          notes?: string | null
          photo_url?: string
          position?: string | null
          reason?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_product_id?: string | null
          status?: string
          typed_sku?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidentified_items_resolved_product_id_fkey"
            columns: ["resolved_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      wholesale_batches: {
        Row: {
          batch_number: string
          created_at: string
          id: string
          is_completed: boolean
          shipping_stage: string | null
          warehouse: string
        }
        ComputedFields: never
        Insert: {
          batch_number: string
          created_at?: string
          id?: string
          is_completed?: boolean
          shipping_stage?: string | null
          warehouse: string
        }
        Update: {
          batch_number?: string
          created_at?: string
          id?: string
          is_completed?: boolean
          shipping_stage?: string | null
          warehouse?: string
        }
        Relationships: []
      }
      wholesale_documents: {
        Row: {
          batch_id: string | null
          created_at: string
          doc_type: string
          file_name: string | null
          file_url: string | null
          id: string
          warehouse: string
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          created_at?: string
          doc_type?: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          warehouse: string
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          doc_type?: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          warehouse?: string
        }
        Relationships: [
          {
            foreignKeyName: "wholesale_documents_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "wholesale_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      wholesale_items: {
        Row: {
          alibaba_link: string | null
          alibaba_order_id: string | null
          alibaba_title: string | null
          batch_id: string | null
          carton_count: number | null
          created_at: string
          description: string | null
          hs_code: string | null
          hs_confidence: string | null
          hs_notes: string | null
          hs_requires_certification: boolean | null
          hs_reviewed: boolean
          id: string
          image_url: string | null
          images: NonNullable<Json>
          listing_status: string
          logistics_stage: string
          notes: string | null
          old_price: number | null
          quantity: number | null
          selling_price: number | null
          shipping_mark: string | null
          sku: string
          storefront_product_id: string | null
          supplier_group_id: string | null
          title: string | null
          title_ru: string | null
          unit_price: number | null
          updated_at: string
          warehouse: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          alibaba_link?: string | null
          alibaba_order_id?: string | null
          alibaba_title?: string | null
          batch_id?: string | null
          carton_count?: number | null
          created_at?: string
          description?: string | null
          hs_code?: string | null
          hs_confidence?: string | null
          hs_notes?: string | null
          hs_requires_certification?: boolean | null
          hs_reviewed?: boolean
          id?: string
          image_url?: string | null
          images?: NonNullable<Json>
          listing_status?: string
          logistics_stage?: string
          notes?: string | null
          old_price?: number | null
          quantity?: number | null
          selling_price?: number | null
          shipping_mark?: string | null
          sku: string
          storefront_product_id?: string | null
          supplier_group_id?: string | null
          title?: string | null
          title_ru?: string | null
          unit_price?: number | null
          updated_at?: string
          warehouse: string
          weight_kg?: number | null
        }
        Update: {
          alibaba_link?: string | null
          alibaba_order_id?: string | null
          alibaba_title?: string | null
          batch_id?: string | null
          carton_count?: number | null
          created_at?: string
          description?: string | null
          hs_code?: string | null
          hs_confidence?: string | null
          hs_notes?: string | null
          hs_requires_certification?: boolean | null
          hs_reviewed?: boolean
          id?: string
          image_url?: string | null
          images?: NonNullable<Json>
          listing_status?: string
          logistics_stage?: string
          notes?: string | null
          old_price?: number | null
          quantity?: number | null
          selling_price?: number | null
          shipping_mark?: string | null
          sku?: string
          storefront_product_id?: string | null
          supplier_group_id?: string | null
          title?: string | null
          title_ru?: string | null
          unit_price?: number | null
          updated_at?: string
          warehouse?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wholesale_items_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "wholesale_batches"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _accountant_failed_shipments: {
        Args: {
          p_from: string
          p_sku_search?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: {
          event_date: string
          failed_fee: number
          payout_date: string
          shipment_id: string
          source: string
          store: string
        }[]
      }
      _accountant_lines: {
        Args: {
          p_from: string
          p_sku_search?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: {
          attributed_amount: number
          final_price: number
          gross_amount: number
          is_gift: boolean
          line_idx: number
          net_payout: number
          onway_fee: number
          order_number: string
          payout_date: string
          qty: number
          sale_date: string
          shipment_id: string
          sku: string
          source: string
          store: string
          title: string
          tracking_number: string
        }[]
      }
      _accountant_returned_lines: {
        Args: {
          p_from: string
          p_sku_search?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: {
          event_date: string
          failed_fee: number
          is_gift: boolean
          order_number: string
          payout_date: string
          qty: number
          shipment_id: string
          sku: string
          source: string
          store: string
          title: string
          tracking_number: string
        }[]
      }
      accountant_by_sku: {
        Args: {
          p_from: string
          p_sku_search?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: Json
      }
      accountant_export_line_items: {
        Args: {
          p_from: string
          p_sku_search?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: Json
      }
      accountant_list_gift_items: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      accountant_returned_items: {
        Args: {
          p_from: string
          p_group_by?: string
          p_period_key?: string
          p_sku_search?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: Json
      }
      accountant_sales: {
        Args: {
          p_from: string
          p_include_returned?: boolean
          p_page?: number
          p_page_size?: number
          p_sku_search?: string
          p_sort_by?: string
          p_sort_dir?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: Json
      }
      accountant_summary: {
        Args: {
          p_from: string
          p_group_by?: string
          p_sku_search?: string
          p_source?: string
          p_store?: string
          p_to: string
        }
        Returns: Json
      }
      accountant_update_gift_item: {
        Args: {
          p_code: string
          p_display_title?: string
          p_is_active?: boolean
          p_unit_value: number
        }
        Returns: Json
      }
      adjust_product_stock: {
        Args: {
          p_comment?: string
          p_mode: string
          p_product_id: string
          p_value: number
        }
        Returns: {
          new_value: number
          previous_value: number
        }[]
      }
      admin_order_counts: {
        Args: { p_order_ids?: string[]; p_store?: string }
        Returns: Json
      }
      apply_order_cancel_stock: {
        Args: { p_order_id: string; p_restore?: boolean }
        Returns: number
      }
      apply_order_cancel_stock_core: {
        Args: {
          p_actor: string
          p_actor_email: string
          p_order_id: string
          p_restore: boolean
        }
        Returns: number
      }
      apply_order_confirm_stock: {
        Args: { p_order_id: string }
        Returns: number
      }
      assign_packing_run_slots: {
        Args: { actor: string; p_slot_count: number; p_wave_id: string }
        Returns: {
          assigned: number
          run_id: string
          run_number: number
        }[]
      }
      bulk_fulfill_orders: {
        Args: {
          p_actor?: string
          p_batch_id: string
          p_rows: Json
          p_source_file: string
        }
        Returns: {
          applied_order_ids: string[]
          conflicted_order_ids: string[]
        }[]
      }
      bulk_update_tracking: {
        Args: { rows: Json }
        Returns: {
          missing_order_ids: string[]
          updated_count: number
        }[]
      }
      call_queue_actor: { Args: Record<PropertyKey, never>; Returns: string }
      call_queue_assign: {
        Args: { p_operator: string; p_order_id: string }
        Returns: undefined
      }
      call_queue_autoend_shifts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      call_queue_cfg: {
        Args: Record<PropertyKey, never>
        Returns: {
          backlog_mix: number
          catch_up_enabled: boolean
          catch_up_gap_minutes: number
          enabled_operators: string[]
          id: boolean
          lock_minutes: number
          manager_emails: string[]
          max_attempts: number
          morning_block_until: string
          night_first_call_after: string
          night_from: string
          night_retry_slot: string
          night_to: string
          operators_use_queue: boolean
          retry_every_n: number
          retry_gap_minutes: number
          updated_at: string
          updated_by: string | null
          work_end: string
          work_start: string
        }
        SetofOptions: {
          from: "*"
          to: "call_queue_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      call_queue_compute_retry: {
        Args: {
          p_attempts: number
          p_first_at: string
          p_gap: number
          p_max: number
          p_now: string
          p_work_end: string
          p_work_start: string
        }
        Returns: string
      }
      call_queue_force_release: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      call_queue_is_manager: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      call_queue_is_night: {
        Args: { p_created: string; p_from: string; p_to: string }
        Returns: boolean
      }
      call_queue_is_open: {
        Args: {
          o: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      call_queue_next: { Args: { p_store: string }; Returns: Json }
      call_queue_night_held: {
        Args: {
          o: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >
          p_now: string
        }
        Returns: boolean
      }
      call_queue_on_shift: { Args: { p_email: string }; Returns: boolean }
      call_queue_override: { Args: { p_order_id: string }; Returns: undefined }
      call_queue_rank:
        | {
            Args: {
              p_created: string
              p_due: string
              p_last: string
              p_morning_until: string
              p_now: string
              p_retry_turn: boolean
              p_tier: number
              p_we: string
              p_ws: string
            }
            Returns: number[]
          }
        | {
            Args: {
              p_created: string
              p_due: string
              p_has_backlog: boolean
              p_last: string
              p_morning_until: string
              p_now: string
              p_old_turn: boolean
              p_retry_turn: boolean
              p_tier: number
              p_we: string
              p_ws: string
            }
            Returns: number[]
          }
        | {
            Args: {
              p_attempts: number
              p_created: string
              p_due: string
              p_has_backlog: boolean
              p_last: string
              p_morning_until: string
              p_now: string
              p_old_turn: boolean
              p_retry_turn: boolean
              p_tier: number
              p_we: string
              p_ws: string
            }
            Returns: number[]
          }
      call_queue_release: { Args: { p_order_id: string }; Returns: undefined }
      call_queue_release_view: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      call_queue_reopen: { Args: { p_order_id: string }; Returns: Json }
      call_queue_schedule_retry: { Args: { p_order_id: string }; Returns: Json }
      call_queue_shift_start: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      call_queue_stats: { Args: { p_store: string }; Returns: Json }
      call_queue_store_match: {
        Args: { p_order_id: string; p_store: string }
        Returns: boolean
      }
      call_queue_team_locks: {
        Args: Record<PropertyKey, never>
        Returns: {
          locked_by: string
          locked_until: string
          order_id: string
          order_number: string
        }[]
      }
      call_queue_tier: {
        Args: {
          o: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >
          p_caller: string
          p_gap_minutes: number
        }
        Returns: number
      }
      call_queue_undo: {
        Args: { p_event_ids: string[]; p_order_id: string; p_snapshot: Json }
        Returns: Json
      }
      camera_landing_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      camera_order_delivered: { Args: { p_order: string }; Returns: boolean }
      camera_review_feed: { Args: { p_preview?: boolean }; Returns: Json }
      camera_review_sms_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          order_id: string
          order_number: string
          phone: string
        }[]
      }
      camera_review_token_info: { Args: { p_token: string }; Returns: Json }
      camera_submit_review: {
        Args: {
          p_photos?: Json
          p_rating: number
          p_text: string
          p_token: string
        }
        Returns: string
      }
      can_manage_product_photo_reviews: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      complete_packing_wave: {
        Args: { actor: string; p_force: boolean; p_wave_id: string }
        Returns: {
          completed: boolean
          unpacked: number
        }[]
      }
      courier_feed_status: { Args: Record<PropertyKey, never>; Returns: Json }
      courier_items_key: { Args: { p: Json }; Returns: string }
      courier_label_daily_stats: {
        Args: { p_day?: string; p_store?: string }
        Returns: Json
      }
      courier_link_returns: { Args: { p_trackings: string[] }; Returns: Json }
      courier_sync_orders: {
        Args: { p_batch_id: string; p_rows: Json }
        Returns: Json
      }
      courier_upsert_shipment: {
        Args: { p_history: Json; p_row: Json; p_source?: string }
        Returns: Json
      }
      create_packing_wave: {
        Args: { actor: string }
        Returns: {
          multi_sku: number
          single_sku: number
          total: number
          wave_id: string
          wave_number: number
        }[]
      }
      create_replacement_order: {
        Args: {
          p_actor: string
          p_items: Json
          p_lead_id: string
          p_note: string
          p_original_id: string
          p_reason: string
        }
        Returns: Json
      }
      create_wholesale_item: {
        Args: { p_batch_id: string }
        Returns: {
          alibaba_link: string | null
          alibaba_order_id: string | null
          alibaba_title: string | null
          batch_id: string | null
          carton_count: number | null
          created_at: string
          description: string | null
          hs_code: string | null
          hs_confidence: string | null
          hs_notes: string | null
          hs_requires_certification: boolean | null
          hs_reviewed: boolean
          id: string
          image_url: string | null
          images: NonNullable<Json>
          listing_status: string
          logistics_stage: string
          notes: string | null
          old_price: number | null
          quantity: number | null
          selling_price: number | null
          shipping_mark: string | null
          sku: string
          storefront_product_id: string | null
          supplier_group_id: string | null
          title: string | null
          title_ru: string | null
          unit_price: number | null
          updated_at: string
          warehouse: string
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "wholesale_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      deduct_order_stock_once: {
        Args: { p_actor?: string; p_actor_email?: string; p_order_id: string }
        Returns: number
      }
      dispatch_telegram_owner_alert: { Args: { p_body: Json }; Returns: number }
      gen_tracking_token: { Args: Record<PropertyKey, never>; Returns: string }
      ip_geo_refresh: { Args: { p_order_id: string }; Returns: undefined }
      is_accountant_or_admin: { Args: { user_id: string }; Returns: boolean }
      is_active_accountant: { Args: { user_id: string }; Returns: boolean }
      is_active_admin: { Args: { user_id: string }; Returns: boolean }
      is_active_staff: { Args: { user_id: string }; Returns: boolean }
      is_queue_only_operator: { Args: { p_uid: string }; Returns: boolean }
      is_test_order: { Args: { p_order_id: string }; Returns: boolean }
      is_test_sku: { Args: { p_sku: string }; Returns: boolean }
      lead_recovery_results: {
        Args: Record<PropertyKey, never>
        Returns: {
          address_entered: number
          address_rate: number
          campaign: string
          confirmation_rate: number
          delivered: number
          failed: number
          link_opened: number
          self_confirmed: number
          sent: number
        }[]
      }
      mark_stockout_waitlist: {
        Args: { p_attempt_id: string }
        Returns: undefined
      }
      match_products_by_fingerprint: {
        Args: { exclude_id?: string; match_limit?: number; query_fp: string }
        Returns: {
          description: string
          id: string
          image: string
          images: Json
          similarity: number
          sku: string
          title: string
        }[]
      }
      new_year_bundle_order_count: {
        Args: { p_exclude_order_id?: string }
        Returns: number
      }
      new_year_bundle_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          offer_cap: number
          order_count: number
          remaining: number
        }[]
      }
      onway_claim_shipment: {
        Args: { p_order_id: string; p_version: number }
        Returns: boolean
      }
      onway_expected_payout_date: {
        Args: { p_sale_date: string }
        Returns: string
      }
      onway_review_save: {
        Args: {
          p_actor: string
          p_address: string
          p_decision: string
          p_name: string
          p_order_id: string
          p_phone: string
          p_region_id: string
          p_tracking?: string
          p_version: number
        }
        Returns: Json
      }
      operator_customer_history: { Args: { p_order_id: string }; Returns: Json }
      operator_delivery_quality: {
        Args: { p_from: string; p_to: string }
        Returns: {
          matched: boolean
          operator: string
          order_id: string
          status: string
          total: number
        }[]
      }
      operator_holds_customer_lock: {
        Args: { p_email: string; p_order_id: string }
        Returns: boolean
      }
      order_is_delivered: { Args: { p_order_id: string }; Returns: boolean }
      orders_intentional_hold: {
        Args: {
          p_expected_version?: number
          p_order_id: string
          p_updates: Json
        }
        Returns: number
      }
      product_delivered_order_count: {
        Args: { p_product_id: string; p_sku: string }
        Returns: number
      }
      product_landing_stats: {
        Args: { p_product_id?: string; p_sku: string }
        Returns: Json
      }
      product_photo_review_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          product_id: string
          review_count: number
        }[]
      }
      product_photo_review_feed: {
        Args: { p_product_id: string }
        Returns: Json
      }
      product_review_feed: {
        Args: { p_preview?: boolean; p_product_id?: string; p_sku: string }
        Returns: Json
      }
      product_review_sms_candidates: {
        Args: { p_product_id?: string; p_sku: string }
        Returns: {
          order_id: string
          order_number: string
          phone: string
        }[]
      }
      record_stockout_attempt: {
        Args: {
          p_payload: Json
          p_phone: string
          p_product_handle: string
          p_product_id: string
          p_sku: string
        }
        Returns: {
          attempt_count: number
          deduped: boolean
          id: string
        }[]
      }
      reorder_product_photo_reviews: {
        Args: { p_ids: string[]; p_product_id: string }
        Returns: undefined
      }
      review_photo_upload_allowed: {
        Args: { p_path: string }
        Returns: boolean
      }
      scratch_lead_link: {
        Args: { p_lead_id: string; p_order_id: string }
        Returns: undefined
      }
      scratch_lead_submit: {
        Args: {
          p_is_test: boolean
          p_landing_slug: string
          p_phone: string
          p_sku: string
        }
        Returns: string
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      sms_claim_retry: {
        Args: {
          p_content: string
          p_order_number: string
          p_phone: string
          p_type: string
        }
        Returns: string
      }
      sms_enqueue: {
        Args: {
          p_max_seq: number
          p_order_id: string
          p_send_after: string
          p_type: string
        }
        Returns: boolean
      }
      storefront_add_upsell_items: {
        Args: {
          p_items: Json
          p_order_id: string
          p_shipping_fee: number
          p_subtotal: number
          p_total: number
        }
        Returns: undefined
      }
      storefront_apply_bump: {
        Args: {
          p_image_url: string
          p_line_total: number
          p_order_id: string
          p_product_id: string
          p_quantity: number
          p_sku: string
          p_title: string
          p_unit_price: number
        }
        Returns: undefined
      }
      storefront_check_duplicate_order: {
        Args: { p_hours?: number; p_phone: string; p_sku: string }
        Returns: {
          created_at: string
          order_id: string
          order_number: string
        }[]
      }
      storefront_find_repeat_order: {
        Args: { p_cookie_hash?: string; p_phone: string; p_skus: string[] }
        Returns: {
          created_at: string
          order_id: string
          order_number: string
          stage: string
          tracking_token: string
        }[]
      }
      storefront_get_last_address_by_phone: {
        Args: { p_phone: string }
        Returns: {
          address_line1: string
          city: string
          is_tbilisi: boolean
          normalized_address: string
          normalized_city: string
          region: string
        }[]
      }
      storefront_log_order_event: {
        Args: {
          p_actor: string
          p_event_type: string
          p_order_id: string
          p_payload: Json
        }
        Returns: undefined
      }
      storefront_log_system_event: {
        Args: {
          p_actor_id: string
          p_entity_id: string
          p_entity_type: string
          p_error_message: string
          p_event_type: string
          p_payload: Json
          p_status: string
        }
        Returns: undefined
      }
      storefront_mark_address_skipped: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      storefront_recent_addresses: {
        Args: { p_limit?: number }
        Returns: {
          address: string
        }[]
      }
      storefront_recent_cities: {
        Args: { p_limit?: number }
        Returns: {
          city: string
        }[]
      }
      storefront_update_order_address: {
        Args: {
          p_address_line1: string
          p_address_status: string
          p_city: string
          p_is_tbilisi: boolean
          p_order_id: string
          p_region: string
        }
        Returns: undefined
      }
      storefront_update_order_upsell: {
        Args: {
          p_order_id: string
          p_shipping_fee: number
          p_subtotal: number
          p_total: number
        }
        Returns: undefined
      }
      support_actor: { Args: Record<PropertyKey, never>; Returns: string }
      support_add_working_days: {
        Args: { p_n: number; p_ts: string }
        Returns: string
      }
      support_enqueue_sms: {
        Args: { p_after: string; p_request_id: string; p_type: string }
        Returns: boolean
      }
      support_quiet_shift: { Args: { p_ts: string }; Returns: string }
      support_ticket_assign: {
        Args: { p_request_id: string; p_to: string }
        Returns: undefined
      }
      support_ticket_create: {
        Args: {
          p_order_id: string
          p_reason: string
          p_source?: string
          p_text: string
        }
        Returns: Json
      }
      support_ticket_mark_seen: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      support_ticket_post_update: {
        Args: {
          p_body: string
          p_link: string
          p_notify: boolean
          p_request_id: string
          p_status: string
          p_video: string
        }
        Returns: Json
      }
      support_ticket_release: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      support_ticket_replace: {
        Args: { p_note: string; p_request_id: string }
        Returns: Json
      }
      support_ticket_resolve: {
        Args: { p_note: string; p_request_id: string; p_resolution: string }
        Returns: undefined
      }
      telegram_operator_daily_stats: {
        Args: { p_from: string; p_to: string }
        Returns: {
          callback: number
          calls: number
          cancelled: number
          confirmed: number
          first_activity: string
          last_activity: string
          no_answer: number
          operator: string
          reviewed: number
        }[]
      }
      tracking_reminder_visit: {
        Args: { p_order_id: string; p_sms_id: string }
        Returns: undefined
      }
      tracking_save_address: {
        Args: {
          p_address: string
          p_name?: string
          p_order_id: string
          p_region_id: string
          p_sms_id?: string
        }
        Returns: Json
      }
    }
    Enums: {
      product_review_channel:
        | "facebook"
        | "instagram"
        | "tiktok"
        | "whatsapp"
        | "phone_call"
        | "sms"
        | "website"
        | "other"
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
      product_review_channel: [
        "facebook",
        "instagram",
        "tiktok",
        "whatsapp",
        "phone_call",
        "sms",
        "website",
        "other",
      ],
    },
  },
} as const
