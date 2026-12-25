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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      app_release_notes: {
        Row: {
          highlights: Json
          published_at: string
          title: string
          update_id: string
        }
        Insert: {
          highlights: Json
          published_at?: string
          title: string
          update_id: string
        }
        Update: {
          highlights?: Json
          published_at?: string
          title?: string
          update_id?: string
        }
        Relationships: []
      }
      areas: {
        Row: { division: string; id: number; name: string }
        Insert: { division: string; id?: never; name: string }
        Update: { division?: string; id?: never; name?: string }
        Relationships: []
      }
      ball_events: {
        Row: {
          angle: number | null
          bowler_key: string | null
          created_at: string
          delivery_kind: string | null
          dismissal: string | null
          fielder_key: string | null
          id: string
          innings: number
          is_legal: boolean | null
          kind: string
          match_id: string
          next_batter_key: string | null
          non_striker_key: string | null
          out_key: string | null
          runs: number | null
          seq: number
          striker_key: string | null
          total_runs: number | null
          voided_at: string | null
        }
        Insert: {
          angle?: number | null
          bowler_key?: string | null
          created_at?: string
          delivery_kind?: string | null
          dismissal?: string | null
          fielder_key?: string | null
          id: string
          innings: number
          is_legal?: boolean | null
          kind: string
          match_id: string
          next_batter_key?: string | null
          non_striker_key?: string | null
          out_key?: string | null
          runs?: number | null
          seq?: never
          striker_key?: string | null
          total_runs?: number | null
          voided_at?: string | null
        }
        Update: {
          angle?: number | null
          bowler_key?: string | null
          created_at?: string
          delivery_kind?: string | null
          dismissal?: string | null
          fielder_key?: string | null
          id?: string
          innings?: number
          is_legal?: boolean | null
          kind?: string
          match_id?: string
          next_batter_key?: string | null
          non_striker_key?: string | null
          out_key?: string | null
          runs?: number | null
          seq?: never
          striker_key?: string | null
          total_runs?: number | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ball_events_match_id_bowler_key_fkey"
            columns: ["match_id", "bowler_key"]
            isOneToOne: false
            referencedRelation: "match_players"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_bowler_key_fkey"
            columns: ["match_id", "bowler_key"]
            isOneToOne: false
            referencedRelation: "player_match_figures"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_fielder_key_fkey"
            columns: ["match_id", "fielder_key"]
            isOneToOne: false
            referencedRelation: "match_players"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_fielder_key_fkey"
            columns: ["match_id", "fielder_key"]
            isOneToOne: false
            referencedRelation: "player_match_figures"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ball_events_match_id_next_batter_key_fkey"
            columns: ["match_id", "next_batter_key"]
            isOneToOne: false
            referencedRelation: "match_players"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_next_batter_key_fkey"
            columns: ["match_id", "next_batter_key"]
            isOneToOne: false
            referencedRelation: "player_match_figures"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_non_striker_key_fkey"
            columns: ["match_id", "non_striker_key"]
            isOneToOne: false
            referencedRelation: "match_players"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_non_striker_key_fkey"
            columns: ["match_id", "non_striker_key"]
            isOneToOne: false
            referencedRelation: "player_match_figures"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_out_key_fkey"
            columns: ["match_id", "out_key"]
            isOneToOne: false
            referencedRelation: "match_players"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_out_key_fkey"
            columns: ["match_id", "out_key"]
            isOneToOne: false
            referencedRelation: "player_match_figures"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_striker_key_fkey"
            columns: ["match_id", "striker_key"]
            isOneToOne: false
            referencedRelation: "match_players"
            referencedColumns: ["match_id", "key"]
          },
          {
            foreignKeyName: "ball_events_match_id_striker_key_fkey"
            columns: ["match_id", "striker_key"]
            isOneToOne: false
            referencedRelation: "player_match_figures"
            referencedColumns: ["match_id", "key"]
          },
        ]
      }
      friendly_abandoned_ids: {
        Row: {
          abandoned_at: string
          match_id: string
          user_id: string
        }
        Insert: {
          abandoned_at?: string
          match_id: string
          user_id?: string
        }
        Update: {
          abandoned_at?: string
          match_id?: string
          user_id?: string
        }
        Relationships: []
      }
      invitations: {
        Row: {
          created_at: string
          expires_at: string
          from_user: string
          id: string
          kind: string
          resolved_at: string | null
          status: string
          team_id: string | null
          to_user: string
          tournament_id: string | null
        }
        Insert: {
          created_at?: string
          expires_at: string
          from_user: string
          id?: string
          kind: string
          resolved_at?: string | null
          status?: string
          team_id?: string | null
          to_user: string
          tournament_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          from_user?: string
          id?: string
          kind?: string
          resolved_at?: string | null
          status?: string
          team_id?: string | null
          to_user?: string
          tournament_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      match_players: {
        Row: {
          came_on: boolean
          in_playing_xi: boolean
          key: string
          match_id: string
          name: string
          profile_id: string | null
          role: string | null
          side: string
          sort_order: number
        }
        Insert: {
          came_on?: boolean
          in_playing_xi?: boolean
          key: string
          match_id: string
          name: string
          profile_id?: string | null
          role?: string | null
          side: string
          sort_order: number
        }
        Update: {
          came_on?: boolean
          in_playing_xi?: boolean
          key?: string
          match_id?: string
          name?: string
          profile_id?: string | null
          role?: string | null
          side?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_players_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      match_scorers: {
        Row: {
          added_at: string
          match_id: string
          user_id: string
        }
        Insert: {
          added_at?: string
          match_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          match_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_scorers_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          fixture_ref: string | null
          id: string
          match_days: number | null
          overs_limit: number
          min_overs_per_bowler: number | null
          short_pitch: boolean
          overs_per_bowler: number | null
          record_shots: boolean
          result_margin: number | null
          result_summary: string | null
          result_type: string | null
          scheduled_at: string | null
          score_head: string | null
          started_at: string | null
          status: string
          team_a_balls: number | null
          team_a_id: string | null
          team_b_id: string | null
          team_a_image_url: string | null
          team_a_name: string
          team_a_runs: number | null
          team_a_short: string
          team_a_tone: string
          team_a_wickets: number | null
          team_b_balls: number | null
          team_b_image_url: string | null
          team_b_name: string
          team_b_runs: number | null
          team_b_short: string
          team_b_tone: string
          team_b_wickets: number | null
          title: string | null
          toss_decision: string | null
          toss_winner_side: string | null
          tournament_id: string | null
          updated_at: string
          venue: string | null
          winner_side: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          fixture_ref?: string | null
          id?: string
          match_days?: number | null
          overs_limit?: number
          min_overs_per_bowler?: number | null
          short_pitch?: boolean
          overs_per_bowler?: number | null
          record_shots?: boolean
          result_margin?: number | null
          result_summary?: string | null
          result_type?: string | null
          scheduled_at?: string | null
          score_head?: string | null
          started_at?: string | null
          status?: string
          team_a_balls?: number | null
          team_a_id?: string | null
          team_b_id?: string | null
          team_a_image_url?: string | null
          team_a_name: string
          team_a_runs?: number | null
          team_a_short: string
          team_a_tone: string
          team_a_wickets?: number | null
          team_b_balls?: number | null
          team_b_image_url?: string | null
          team_b_name: string
          team_b_runs?: number | null
          team_b_short: string
          team_b_tone: string
          team_b_wickets?: number | null
          title?: string | null
          toss_decision?: string | null
          toss_winner_side?: string | null
          tournament_id?: string | null
          updated_at?: string
          venue?: string | null
          winner_side?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          fixture_ref?: string | null
          id?: string
          match_days?: number | null
          overs_limit?: number
          min_overs_per_bowler?: number | null
          short_pitch?: boolean
          overs_per_bowler?: number | null
          record_shots?: boolean
          result_margin?: number | null
          result_summary?: string | null
          result_type?: string | null
          scheduled_at?: string | null
          score_head?: string | null
          started_at?: string | null
          status?: string
          team_a_balls?: number | null
          team_a_id?: string | null
          team_b_id?: string | null
          team_a_image_url?: string | null
          team_a_name?: string
          team_a_runs?: number | null
          team_a_short?: string
          team_a_tone?: string
          team_a_wickets?: number | null
          team_b_balls?: number | null
          team_b_image_url?: string | null
          team_b_name?: string
          team_b_runs?: number | null
          team_b_short?: string
          team_b_tone?: string
          team_b_wickets?: number | null
          title?: string | null
          toss_decision?: string | null
          toss_winner_side?: string | null
          tournament_id?: string | null
          updated_at?: string
          venue?: string | null
          winner_side?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          data: Json
          id: string
          kind: string
          message: string
          pushed_at: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          data?: Json
          id?: string
          kind: string
          message: string
          pushed_at?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          kind?: string
          message?: string
          pushed_at?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          blood_group: string | null
          id: string
          national_id: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          blood_group?: string | null
          id: string
          national_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          blood_group?: string | null
          id?: string
          national_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          area: string | null
          area_id: number | null
          avatar_url: string | null
          batting_style: string | null
          created_at: string
          district: string | null
          full_name: string | null
          id: string
          role: string | null
          updated_at: string
        }
        Insert: {
          area?: string | null
          area_id?: number | null
          avatar_url?: string | null
          batting_style?: string | null
          created_at?: string
          district?: string | null
          full_name?: string | null
          id: string
          role?: string | null
          updated_at?: string
        }
        Update: {
          area?: string | null
          area_id?: number | null
          avatar_url?: string | null
          batting_style?: string | null
          created_at?: string
          district?: string | null
          full_name?: string | null
          id?: string
          role?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_tickets: {
        Row: { created_at: string; id: string; token: string }
        Insert: { created_at?: string; id: string; token: string }
        Update: { created_at?: string; id?: string; token?: string }
        Relationships: []
      }
      push_tokens: {
        Row: { created_at: string; id: string; platform: string; token: string; updated_at: string; user_id: string }
        Insert: { created_at?: string; id?: string; platform: string; token: string; updated_at?: string; user_id: string }
        Update: { created_at?: string; id?: string; platform?: string; token?: string; updated_at?: string; user_id?: string }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scorer_handover: {
        Row: {
          created_at: string
          expires_at: string
          from_user: string
          id: string
          initiated_by: string
          match_id: string
          resolved_at: string | null
          status: string
          to_user: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          from_user: string
          id?: string
          initiated_by: string
          match_id: string
          resolved_at?: string | null
          status?: string
          to_user: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          from_user?: string
          id?: string
          initiated_by?: string
          match_id?: string
          resolved_at?: string | null
          status?: string
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "scorer_handover_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          availability: string
          availability_updated_at: string | null
          is_captain: boolean
          joined_at: string
          profile_id: string
          role: string
          team_id: string
        }
        Insert: {
          availability?: string
          availability_updated_at?: string | null
          is_captain?: boolean
          joined_at?: string
          profile_id: string
          role: string
          team_id: string
        }
        Update: {
          availability?: string
          availability_updated_at?: string | null
          is_captain?: boolean
          joined_at?: string
          profile_id?: string
          role?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_syncs: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          match_id: string | null
          requested_by: string
          resolved_at: string | null
          status: string
          team_id: string
          tournament_id: string | null
        }
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          match_id?: string | null
          requested_by: string
          resolved_at?: string | null
          status?: string
          team_id: string
          tournament_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          match_id?: string | null
          requested_by?: string
          resolved_at?: string | null
          status?: string
          team_id?: string
          tournament_id?: string | null
        }
        Relationships: []
      }
      teams: {
        Row: {
          area: string | null
          area_id: number | null
          created_at: string
          created_by: string | null
          district: string | null
          id: string
          logo_url: string | null
          registered_at: string | null
          name: string
          short_name: string
          tone: string
          updated_at: string
        }
        Insert: {
          area?: string | null
          area_id?: number | null
          created_at?: string
          created_by?: string | null
          district?: string | null
          id: string
          logo_url?: string | null
          registered_at?: string | null
          name: string
          short_name: string
          tone?: string
          updated_at?: string
        }
        Update: {
          area?: string | null
          area_id?: number | null
          created_at?: string
          created_by?: string | null
          district?: string | null
          id?: string
          logo_url?: string | null
          registered_at?: string | null
          name?: string
          short_name?: string
          tone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_fixtures: {
        Row: {
          away_label: string | null
          away_team_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          home_label: string | null
          home_team_id: string | null
          id: string
          match_date: string
          match_id: string | null
          number: number
          round: number
          stage: string
          start_min: number
          status: string
          tournament_id: string
          updated_at: string
        }
        Insert: {
          away_label?: string | null
          away_team_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          home_label?: string | null
          home_team_id?: string | null
          id?: string
          match_date: string
          match_id?: string | null
          number: number
          round: number
          stage: string
          start_min: number
          status?: string
          tournament_id: string
          updated_at?: string
        }
        Update: {
          away_label?: string | null
          away_team_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          home_label?: string | null
          home_team_id?: string | null
          id?: string
          match_date?: string
          match_id?: string | null
          number?: number
          round?: number
          stage?: string
          start_min?: number
          status?: string
          tournament_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_fixtures_away_team_id_fkey"
            columns: ["away_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_fixtures_home_team_id_fkey"
            columns: ["home_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_fixtures_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_fixtures_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_squads: {
        Row: {
          added_at: string
          added_by: string | null
          profile_id: string
          team_id: string
          tournament_id: string
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          profile_id: string
          team_id: string
          tournament_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          profile_id?: string
          team_id?: string
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_squads_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_squads_team_id_profile_id_fkey"
            columns: ["team_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["team_id", "profile_id"]
          },
          {
            foreignKeyName: "tournament_squads_tournament_id_team_id_fkey"
            columns: ["tournament_id", "team_id"]
            isOneToOne: false
            referencedRelation: "tournament_teams"
            referencedColumns: ["tournament_id", "team_id"]
          },
        ]
      }
      tournament_staff: {
        Row: {
          added_at: string
          role: string
          tournament_id: string
          user_id: string
        }
        Insert: {
          added_at?: string
          role: string
          tournament_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          role?: string
          tournament_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_staff_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_staff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_rounds: {
        Row: { advance: number | null; created_at: string; groups: number; kind: string; round: number; tournament_id: string }
        Insert: { advance?: number | null; created_at?: string; groups?: number; kind: string; round: number; tournament_id: string }
        Update: { advance?: number | null; created_at?: string; groups?: number; kind?: string; round?: number; tournament_id?: string }
        Relationships: []
      }
      tournament_round_teams: {
        Row: { group_index: number | null; round: number; slot: number | null; team_id: string; tournament_id: string }
        Insert: { group_index?: number | null; round: number; slot?: number | null; team_id: string; tournament_id: string }
        Update: { group_index?: number | null; round?: number; slot?: number | null; team_id?: string; tournament_id?: string }
        Relationships: []
      }
      tournament_streams: {
        Row: {
          active_match_id: string | null
          created_at: string
          facebook_url: string | null
          is_live: boolean
          overlay_state: Json
          tournament_id: string
          updated_at: string
          updated_by: string | null
          youtube_url: string | null
        }
        Insert: {
          active_match_id?: string | null
          created_at?: string
          facebook_url?: string | null
          is_live?: boolean
          overlay_state?: Json
          tournament_id: string
          updated_at?: string
          updated_by?: string | null
          youtube_url?: string | null
        }
        Update: {
          active_match_id?: string | null
          created_at?: string
          facebook_url?: string | null
          is_live?: boolean
          overlay_state?: Json
          tournament_id?: string
          updated_at?: string
          updated_by?: string | null
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tournament_streams_active_match_id_fkey"
            columns: ["active_match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_streams_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: true
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_streams_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_teams: {
        Row: {
          added_at: string
          added_by: string | null
          eliminated_at: string | null
          group_index: number | null
          team_id: string
          tournament_id: string
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          eliminated_at?: string | null
          group_index?: number | null
          team_id: string
          tournament_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          eliminated_at?: string | null
          group_index?: number | null
          team_id?: string
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_teams_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_teams_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_teams_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          ball: string
          city: string
          competition: string
          cover_url: string | null
          created_at: string
          closed_at: string | null
          deleted_at: string | null
          end_date: string
          first_start_min: number | null
          id: string
          match_format: string
          max_squad: number
          min_overs_per_bowler: number | null
          short_pitch: boolean
          min_squad: number
          name: string
          owner_id: string | null
          overs: number
          players_per_side: number
          profile_url: string | null
          registration_deadline: string | null
          registration_opens: string | null
          schedule_mode: string | null
          schedule_published_at: string | null
          side_format: string
          schedule_grounds: number
          slots_per_day: number | null
          start_date: string
          teams_planned: number
          groups_planned: number
          advance_per_group: number | null
          venue: string
        }
        Insert: {
          ball: string
          city: string
          competition: string
          cover_url?: string | null
          created_at?: string
          closed_at?: string | null
          deleted_at?: string | null
          end_date: string
          first_start_min?: number | null
          id: string
          match_format: string
          max_squad: number
          min_overs_per_bowler: number | null
          short_pitch: boolean
          min_squad: number
          name: string
          owner_id?: string | null
          overs?: number
          players_per_side: number
          profile_url?: string | null
          registration_deadline?: string | null
          registration_opens?: string | null
          schedule_mode?: string | null
          schedule_published_at?: string | null
          side_format: string
          schedule_grounds?: number
          slots_per_day?: number | null
          start_date: string
          teams_planned: number
          groups_planned?: number
          advance_per_group?: number | null
          venue: string
        }
        Update: {
          ball?: string
          city?: string
          competition?: string
          cover_url?: string | null
          created_at?: string
          closed_at?: string | null
          deleted_at?: string | null
          end_date?: string
          first_start_min?: number | null
          id?: string
          match_format?: string
          max_squad?: number
          min_overs_per_bowler?: number | null
          short_pitch?: boolean
          min_squad?: number
          name?: string
          owner_id?: string | null
          overs?: number
          players_per_side?: number
          profile_url?: string | null
          registration_deadline?: string | null
          registration_opens?: string | null
          schedule_mode?: string | null
          schedule_published_at?: string | null
          side_format?: string
          schedule_grounds?: number
          slots_per_day?: number | null
          start_date?: string
          teams_planned?: number
          groups_planned?: number
          advance_per_group?: number | null
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournaments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          created_at: string
          created_by: string | null
          district: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          district: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          district?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "venues_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      player_invites: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          code: string
          context_name: string
          created_at: string
          created_by: string
          expires_at: string
          guest_name: string
          guest_phone: string | null
          guest_role: string
          id: string
          match_id: string | null
          match_player_key: string | null
          match_side: string | null
          scope: string
          status: string
          team_id: string | null
          team_name: string
          tournament_id: string | null
        }
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          code: string
          context_name: string
          created_at?: string
          created_by: string
          expires_at?: string
          guest_name: string
          guest_phone?: string | null
          guest_role?: string
          id?: string
          match_id?: string | null
          match_player_key?: string | null
          match_side?: string | null
          scope: string
          status?: string
          team_id?: string | null
          team_name: string
          tournament_id?: string | null
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          code?: string
          context_name?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          guest_name?: string
          guest_phone?: string | null
          guest_role?: string
          id?: string
          match_id?: string | null
          match_player_key?: string | null
          match_side?: string | null
          scope?: string
          status?: string
          team_id?: string | null
          team_name?: string
          tournament_id?: string | null
        }
        Relationships: []
      }
      referral_claims: {
        Row: {
          created_at: string
          id: string
          invite_id: string
          invitee_id: string
          inviter_id: string
          reward_status: string
        }
        Insert: {
          created_at?: string
          id?: string
          invite_id: string
          invitee_id: string
          inviter_id: string
          reward_status?: string
        }
        Update: {
          created_at?: string
          id?: string
          invite_id?: string
          invitee_id?: string
          inviter_id?: string
          reward_status?: string
        }
        Relationships: []
      }
    }
    Views: {
      tournament_standings: {
        Row: {
          balls_against: number | null
          balls_for: number | null
          logo_url: string | null
          lost: number | null
          name: string | null
          nrr: number | null
          played: number | null
          points: number | null
          round: number | null
          runs_against: number | null
          runs_for: number | null
          short_name: string | null
          team_id: string | null
          tied: number | null
          tone: string | null
          tournament_id: string | null
          won: number | null
        }
        Relationships: []
      }
      player_career_stats: {
        Row: {
          balls_bowled: number | null
          balls_faced: number | null
          batting_average: number | null
          fours: number | null
          highest: number | null
          highest_not_out: boolean | null
          innings: number | null
          matches: number | null
          not_outs: number | null
          profile_id: string | null
          runs: number | null
          runs_conceded: number | null
          sixes: number | null
          wickets: number | null
        }
        Relationships: [
          {
            foreignKeyName: "match_players_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      player_match_figures: {
        Row: {
          balls_bowled: number | null
          balls_faced: number | null
          batted: boolean | null
          completed_at: string | null
          fours: number | null
          key: string | null
          match_id: string | null
          not_out: boolean | null
          profile_id: string | null
          runs: number | null
          runs_conceded: number | null
          sixes: number | null
          wickets: number | null
        }
        Relationships: [
          {
            foreignKeyName: "match_players_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      abandon_friendly_matches: { Args: { p_ids: string[] }; Returns: string[] }
      account_state: { Args: never; Returns: Json }
      accept_invitation: { Args: { p_id: string }; Returns: undefined }
      accept_scorer_handover: { Args: { p_id: string }; Returns: undefined }
      add_tournament_squad_player: {
        Args: { p_profile: string; p_team: string; p_tournament: string }
        Returns: undefined
      }
      add_tournament_team: {
        Args: { p_team: string; p_tournament: string }
        Returns: undefined
      }
      add_venue: { Args: { p_district: string; p_name: string }; Returns: undefined }
      append_ball_event: {
        Args: { p_expected_head: string; p_row: Json }
        Returns: undefined
      }
      begin_scoring_write: { Args: { p_match: string }; Returns: undefined }
      claim_player_invite: {
        Args: { p_code: string }
        Returns: {
          code: string
          context_name: string
          guest_name: string
          guest_role: string
          match_id: string | null
          scope: string
          team_id: string | null
          team_name: string
          tournament_id: string | null
        }[]
      }
      create_player_invite: {
        Args: {
          p_context_name?: string
          p_guest_name: string
          p_guest_phone?: string
          p_guest_role?: string
          p_match_id?: string
          p_match_player_key?: string
          p_match_side?: string
          p_scope: string
          p_team_id?: string
          p_team_name?: string
          p_tournament_id?: string
        }
        Returns: {
          code: string
          context_name: string
          expires_at: string
          guest_name: string
          guest_role: string
          id: string
          team_name: string
        }[]
      }
      preview_player_invite: {
        Args: { p_code: string }
        Returns: {
          claimed_by_me: boolean
          code: string
          context_name: string
          expires_at: string
          guest_name: string
          guest_role: string
          inviter_name: string
          scope: string
          status: string
          team_name: string
        }[]
      }
      revoke_player_invite: { Args: { p_id: string }; Returns: undefined }
      begin_team_change: { Args: { p_team: string }; Returns: string }
      begin_tournament_change: {
        Args: { p_tournament: string }
        Returns: string
      }
      can_score_match: { Args: { p_match: string }; Returns: boolean }
      change_account: {
        Args: { p_action: string; p_days?: number; p_confirm?: string }
        Returns: undefined
      }
      cancel_invitation: { Args: { p_id: string }; Returns: undefined }
      cancel_scorer_handover: { Args: { p_id: string }; Returns: undefined }
      cancel_tournament_fixture: {
        Args: { p_fixture: string; p_reason: string }
        Returns: undefined
      }
      can_manage_team_media: {
        Args: { p_team_text: string }
        Returns: boolean
      }
      claim_push_batch: {
        Args: { p_limit?: number }
        Returns: { data: Json; message: string; notification_id: string; title: string; token: string }[]
      }
      claim_score_head: {
        Args: { p_expected_head: string; p_match: string; p_op: string }
        Returns: boolean
      }
      create_friendly_match: {
        Args: { p_match: Json; p_players: Json; p_scorer?: string }
        Returns: string
      }
      create_team: {
        Args: {
          p_area?: string
          p_district?: string
          p_id: string
          p_logo_url?: string
          p_name: string
          p_short_name: string
          p_tone?: string
        }
        Returns: string
      }
      create_tournament: { Args: { p: Json }; Returns: string }
      create_tournament_team: {
        Args: {
          p_name: string
          p_short_name: string
          p_team: string
          p_tone: string
          p_tournament: string
        }
        Returns: undefined
      }
      delete_team: {
        Args: { p_team: string }
        Returns: undefined
      }
      decline_invitation: { Args: { p_id: string }; Returns: undefined }
      decline_scorer_handover: { Args: { p_id: string }; Returns: undefined }
      delete_friendly_match: { Args: { p_match: string }; Returns: undefined }
      fixture_slot_minutes_for_overs: { Args: { p_overs: number }; Returns: number }
      insert_team: {
        Args: {
          p_area?: string
          p_district?: string
          p_id: string
          p_logo_url?: string
          p_name: string
          p_owner: string
          p_short_name: string
          p_tone?: string
        }
        Returns: string
      }
      link_tournament_team: {
        Args: { p_team: string; p_team_role: string; p_tournament: string }
        Returns: undefined
      }
      mark_notifications_read: {
        Args: { p_ids?: string[] }
        Returns: undefined
      }
      notify_fixture_teams: {
        Args: {
          p_event: string
          p_fixture: string
          p_message: string
          p_title: string
        }
        Returns: undefined
      }
      offer_scorer_handover: {
        Args: { p_match: string; p_to: string }
        Returns: string
      }
      publish_tournament_schedule: {
        Args: { p: Json; p_tournament: string }
        Returns: undefined
      }
      raise_tournament_team_clash: {
        Args: { p_profile: string; p_role: string; p_team: string }
        Returns: undefined
      }
      refresh_tournament_match_totals: {
        Args: { p_match: string }
        Returns: undefined
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      remove_team_member: {
        Args: { p_profile: string; p_team: string }
        Returns: undefined
      }
      remove_tournament_moderator: {
        Args: { p_tournament: string; p_user: string }
        Returns: undefined
      }
      remove_tournament_team: {
        Args: { p_team: string; p_tournament: string }
        Returns: undefined
      }
      draw_tournament_round: {
        Args: { p_advance: number; p_round: number; p_tournament: string }
        Returns: undefined
      }
      set_schedule_grounds: {
        Args: { p_grounds: number; p_tournament: string }
        Returns: undefined
      }
      set_tournament_round_groups: {
        Args: { p_advance: number; p_groups: number; p_round: number; p_tournament: string }
        Returns: undefined
      }
      swap_tournament_round_teams: {
        Args: { p_round: number; p_team_a: string; p_team_b: string; p_tournament: string }
        Returns: undefined
      }
      move_tournament_round_team: {
        Args: { p_group: number; p_round: number; p_team: string; p_tournament: string }
        Returns: undefined
      }
      advance_tournament_round: {
        Args: { p_from: number; p_groups: number; p_teams: string[]; p_tournament: string }
        Returns: undefined
      }
      confirm_knockout_winner: {
        Args: { p_fixture: string; p_winner: string }
        Returns: undefined
      }
      add_tournament_fixtures: {
        Args: { p: Json; p_tournament: string }
        Returns: undefined
      }
      set_tournament_team_eliminated: {
        Args: { p_eliminated: boolean; p_team: string; p_tournament: string }
        Returns: undefined
      }
      close_tournament: { Args: { p_tournament: string }; Returns: undefined }
      get_public_overlay_snapshot: { Args: { p_token: string }; Returns: Json }
      get_tournament_stream_admin: {
        Args: { p_match?: string; p_tournament: string }
        Returns: Json
      }
      rotate_tournament_overlay_token: {
        Args: { p_tournament: string }
        Returns: string
      }
      set_tournament_overlay_state: {
        Args: {
          p_active_match_id: string | null
          p_overlay_state: Json
          p_tournament: string
        }
        Returns: Json
      }
      upsert_tournament_stream: {
        Args: {
          p_facebook_url: string | null
          p_is_live: boolean
          p_tournament: string
          p_youtube_url: string | null
        }
        Returns: {
          active_match_id: string | null
          created_at: string
          facebook_url: string | null
          is_live: boolean
          overlay_state: Json
          tournament_id: string
          updated_at: string
          updated_by: string | null
          youtube_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "tournament_streams"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_tournament: {
        Args: {
          p_cover_url: string | null
          p_end_date: string
          p_overs: number
          p_profile_url: string | null
          p_registration_deadline: string | null
          p_registration_opens: string | null
          p_start_date: string
          p_tournament: string
        }
        Returns: undefined
      }
      rename_tournament_team: {
        Args: { p_name: string; p_team: string; p_tournament: string }
        Returns: undefined
      }
      update_tournament_team_profile: {
        Args: {
          p_logo_url: string | null
          p_team: string
          p_tone: string | null
          p_tournament: string
        }
        Returns: string | null
      }
      delete_tournament: { Args: { p_tournament: string }; Returns: undefined }
      restore_tournament: { Args: { p_tournament: string }; Returns: undefined }
      reopen_match: {
        Args: { p_expected_head: string; p_match: string; p_op: string }
        Returns: undefined
      }
      require_tournament_owner: {
        Args: { p_tournament: string }
        Returns: undefined
      }
      reschedule_tournament_fixture: {
        Args: { p_date: string; p_fixture: string; p_start_min: number }
        Returns: undefined
      }
      save_match_result: {
        Args: {
          p_expected_head: string
          p_match: string
          p_op: string
          p_result: Json
        }
        Returns: undefined
      }
      send_team_owner_invite: {
        Args: { p_team: string; p_to: string; p_tournament: string }
        Returns: string
      }
      send_team_player_invite: {
        Args: { p_team: string; p_to: string }
        Returns: string
      }
      send_tournament_moderator_invite: {
        Args: { p_to: string; p_tournament: string }
        Returns: string
      }
      set_team_captain: {
        Args: { p_profile: string; p_team: string }
        Returns: undefined
      }
      set_team_member_availability: {
        Args: { p_availability: string; p_profile: string; p_team: string }
        Returns: undefined
      }
      set_team_member_role: {
        Args: { p_profile: string; p_role: string; p_team: string }
        Returns: undefined
      }
      set_tournament_squad: {
        Args: { p_players: string[]; p_team: string; p_tournament: string }
        Returns: undefined
      }
      start_tournament_fixture: {
        Args: {
          p_away_xi: string[]
          p_fixture: string
          p_home_xi: string[]
          p_scorer: string
        }
        Returns: string
      }
      team_member_role: {
        Args: { p_profile: string; p_team: string }
        Returns: string
      }
      team_role: { Args: { p_team: string }; Returns: string }
      tournament_schedule_problem: {
        Args: { p_tournament: string }
        Returns: string
      }
      tournament_team_clash: {
        Args: { p_profile: string; p_role: string; p_team: string }
        Returns: string
      }
      leaderboard_players: {
        Args: { p_area_id?: number; p_division?: string; p_limit?: number; p_metric: string; p_min_balls?: number; p_since?: string }
        Returns: {
          balls_bowled: number
          balls_faced: number
          best_overs: number | null
          best_runs: number | null
          best_wickets: number | null
          dots: number
          fours: number
          highest: number | null
          highest_balls: number | null
          highest_not_out: boolean | null
          highest_overs: number | null
          innings: number
          matches: number
          name: string
          outs: number
          profile_id: string
          rank: number
          runs: number
          runs_conceded: number
          sixes: number
          team_name: string
          team_short: string
          wickets: number
        }[]
      }
      hall_of_fame: {
        Args: { p_area_id?: number; p_back?: number; p_division?: string; p_kind: string }
        Returns: Json
      }
      vote_hall_player: {
        Args: { p_area_id?: number; p_division?: string; p_kind: string; p_profile: string; p_starts_on: string; p_vote: boolean }
        Returns: undefined
      }
      leaderboard_teams: {
        Args: { p_area_id?: number; p_division?: string; p_limit?: number; p_metric: string; p_since?: string }
        Returns: {
          area: string | null
          division: string | null
          logo_url: string | null
          losses: number
          matches: number
          mine: boolean
          name: string
          rank: number
          runs: number
          short_name: string
          team_id: string
          wickets: number
          wins: number
        }[]
      }
      public_matches: {
        Args: { p_list: string }
        Returns: {
          completed_at: string | null
          created_at: string
          id: string
          match_days: number | null
          overs_limit: number
          result_summary: string | null
          scheduled_at: string | null
          started_at: string | null
          status: string
          team_a_balls: number | null
          team_a_image_url: string | null
          team_a_name: string
          team_a_runs: number | null
          team_a_short: string
          team_a_tone: string
          team_a_wickets: number | null
          team_b_balls: number | null
          team_b_image_url: string | null
          team_b_name: string
          team_b_runs: number | null
          team_b_short: string
          team_b_tone: string
          team_b_wickets: number | null
          toss_decision: string | null
          toss_winner_side: string | null
          tournament_name: string | null
          winner_side: string | null
        }[]
      }
      public_scorecard: { Args: { p_match: string }; Returns: Json }
      tournament_player_stats: {
        Args: { p_since?: string; p_tournament?: string }
        Returns: {
          balls_bowled: number
          balls_faced: number
          best_overs: number | null
          best_runs: number | null
          best_wickets: number | null
          dots: number
          fours: number
          highest: number | null
          highest_balls: number | null
          highest_not_out: boolean | null
          highest_overs: number | null
          innings: number
          matches: number
          name: string
          outs: number
          profile_id: string
          runs: number
          runs_conceded: number
          sixes: number
          team_name: string
          team_short: string
          wickets: number
        }[]
      }
      transfer_team_ownership: {
        Args: { p_profile: string; p_team: string }
        Returns: undefined
      }
      request_tournament_team: {
        Args: { p_team: string; p_tournament: string }
        Returns: string
      }
      request_team_sync: {
        Args: { p_match?: string; p_tournament?: string }
        Returns: number
      }
      respond_team_sync: {
        Args: { p_accept: boolean; p_sync: string }
        Returns: undefined
      }
      team_busy_reason: {
        Args: { p_team: string; p_tournament?: string }
        Returns: string | null
      }
      register_team: {
        Args: { p_team: string }
        Returns: undefined
      }
      void_ball_events_from: {
        Args: {
          p_event: string
          p_expected_head: string
          p_match: string
          p_op: string
        }
        Returns: undefined
      }
      void_events_from: {
        Args: { p_event: string; p_match: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
