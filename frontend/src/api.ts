export type DrugRecord = {
  warning?: string;
  interactions?: string[];
  max_dose_adult?: string;
  max_dose_child?: string;
  active_ingredient?: string;
  [key: string]: unknown;
};

export type Citation = {
  title: string;
  authority: string;
  page: string | number;
  url: string;
  published: string;
};

export type ChatAnswer = {
  answer: string;
  sources: Citation[];
  disclaimer: string;
};

export type MedicalDocument = {
  file: string;
  title: string;
  authority: string;
  source_url: string;
  publication_date: string;
  retrieval_date: string;
  pdf_pages: number;
  ingestion_status: string;
  exclusion_reason?: string;
};

export type PairwiseInteraction = {
  left: string;
  right: string;
  drug_a_name: string;
  drug_b_name: string;
  status: string;
  severity: 'Contraindicated' | 'Major' | 'Moderate' | 'Minor' | 'No known interaction identified' | 'Unknown / Insufficient evidence' | string;
  interaction_type: string;
  clinical_significance: string;
  mechanism: string;
  potential_adverse_effects: string;
  clinical_recommendations: string;
  monitoring_parameters: string;
  risk_factors?: string;
  patient_considerations?: string;
  evidence_confidence?: string;
  evidence_sources?: { title: string; authority: string; url: string; page?: string; published?: string }[];
  is_established_safe?: boolean;
  is_insufficient_evidence?: boolean;
  uncertainty_reason?: string;
  source?: string;
  source_warning?: string;
};

export type InteractionDetails = {
  pairs: PairwiseInteraction[];
  overall_risk: string;
  overall_level: string;
  severity: string;
  total_pairs: number;
  detected_count: number;
  major_count: number;
  moderate_count: number;
  minor_count: number;
  safe_count: number;
  insufficient_count: number;
  summary: string;
  recommendation: string;
  data_status: string;
  source: string;
};

export type PatientRiskAlert = {
  category: string;
  severity: string;
  title: string;
  description: string;
};

export type PatientRiskAssessment = {
  individualized_risk_score: string;
  alerts: PatientRiskAlert[];
  missing_parameters: string[];
  total_alerts: number;
  has_critical_alerts: boolean;
};

export type AnalysisResult = {
  app_name: string;
  patient_id: string;
  patient_name: string;
  patient: {
    age: number;
    weight: number;
    gender: string;
    medical_conditions: string[];
    medical_history: string;
    allergies: string[];
    medications: string[];
    kidney_function?: string;
    liver_function?: string;
    pregnancy_status?: string;
  };
  generated_at: string;
  report: string;
  report_branding: string;
  ml_enabled: boolean;
  risk_assessment: { status: string; prediction: null; message: string };
  food_interactions: {
    status: string;
    pairs: FoodInteraction[];
    documented_interactions?: FoodInteraction[];
    safe_combinations?: FoodInteraction[];
    documented_count?: number;
    safe_count?: number;
    message: string;
  };
  interaction_details: InteractionDetails;
  patient_risk_assessment?: PatientRiskAssessment;
};

export type FoodInteraction = {
  drug: string;
  canonical_drug?: string;
  food: string;
  food_category?: string;
  severity: string;
  status?: string;
  affected_pharmacokinetics?: string;
  mechanism?: string;
  description: string;
  precaution: string;
  clinical_consequences?: string;
  dietary_recommendations?: string;
  evidence_confidence?: string;
  is_safe?: boolean;
  source: { title: string; authority: string; url: string; page?: string };
  all_sources?: { title: string; authority: string; url: string; page?: string }[];
};

export type MedicationResearch = {
  id: number;
  identifier: string;
  submitted_name: string;
  status: string;
  research_status: string;
  extracted_record: Record<string, string>;
  sources: { title: string; authority: string; url: string; page?: string }[];
  validation_notes: string[];
  error_message: string;
  created_at: string;
  reviewed_by: string;
  review_notes: string;
};

export type PlanComparison = {
  monthly_analyses: string;
  drug_drug: string;
  drug_food: string;
  mechanisms: string;
  references: string;
  multi_drug: string;
  saved_history: string;
  exportable_reports: string;
  gemini_escalation: string;
  priority_support: string;
};

export type SubscriptionPlan = {
  id: string;
  name: string;
  category: 'individual' | 'pharmacist';
  price_monthly: number;
  price_annual: number;
  monthly_quota: number;
  cta: string;
  is_recommended?: boolean;
  is_premium_tier?: boolean;
  features: string[];
  comparison: PlanComparison;
  gemini_tier: string;
  can_export: boolean;
  can_save_history: boolean;
};

export type UserSubscription = {
  user_id: string;
  account_category: 'individual' | 'pharmacist';
  plan_id: string;
  plan_name: string;
  billing_cycle: 'monthly' | 'annual';
  monthly_quota: number;
  used_quota: number;
  remaining_quota: number;
  percent_used: number;
  is_quota_exceeded: boolean;
  cycle_start: string;
  cycle_end: string;
  reset_date: string;
  renewal_date: string;
  status: string;
  plan_details: SubscriptionPlan;
};

export type SubscriptionTransaction = {
  transaction_id: string;
  receipt_number: string;
  user_id: string;
  plan_id: string;
  plan_name?: string;
  account_category: 'individual' | 'pharmacist';
  billing_cycle: 'monthly' | 'annual';
  amount_egp: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  payment_method: string;
  created_at: string;
  completed_at?: string;
};

export type AIRoutingInfo = {
  primary_model: string;
  routed_model: string;
  is_cloud_escalated: boolean;
  escalation_reason: string;
  transparency_notice: string;
  allowed_gemini_tier: string;
};

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
    });
  } catch {
    throw new Error('Could not reach the ph.Aegis server. Check that Flask is running and try again.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body as T;
}

export function splitList(value: string): string[] {
  return value.split(/[\n,;]/).map((item) => item.trim()).filter(Boolean);
}
