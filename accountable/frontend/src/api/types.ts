export type DealStage =
  "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type ContactStatus = "lead" | "qualified" | "customer";

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  deleted_at: string | null;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number;
  organization?: Organization;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  deleted_at: string | null;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  organization: Organization;
  primary_contact_id: number | null;
  primary_contact: Contact | null;
  stage: DealStage;
  value_cents: number;
  probability: number;
  expected_close_date: string | null;
  actual_close_date: string | null;
  won_value_cents: number | null;
  won_at: string | null;
  position: number;
  created_by: string | null;
  updated_by: string | null;
}

export interface Activity {
  id: number;
  type: "note" | "call" | "email";
  description: string;
  event_time: string;
  contact_id: number | null;
  deal_id: number | null;
  follow_up_date: string | null;
  follow_up_done_at: string | null;
  created_by: string | null;
  updated_by: string | null;
}

export interface ActivityInput {
  type: Activity["type"];
  description: string;
  event_time: string;
  follow_up_date: string | null;
  contact_id?: number;
  deal_id?: number;
}

export interface StageSummary {
  deals: Deal[];
  gross_cents: number;
  expected_cents: number;
  count: number;
}

export interface PipelineData {
  stages: Record<DealStage, StageSummary>;
  open_gross_cents: number;
  open_expected_cents: number;
  lost_gross_cents: number;
}

export interface DashboardData {
  summary: {
    won_count: number;
    won_revenue_cents: number;
    open_gross_cents: number;
    open_expected_cents: number;
  };
  months: { month: string; revenue_cents: number; deals: number }[];
  pipeline: Record<DealStage, StageSummary>;
  lost_gross_cents: number;
  recent: (Activity & {
    kind: "activity" | "stage";
    prior_stage?: string;
    new_stage?: string;
  })[];
  followups: (Activity & { overdue: boolean })[];
}
