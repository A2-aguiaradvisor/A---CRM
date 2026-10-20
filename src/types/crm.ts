import type { RecordModel } from 'pocketbase'

export type UserRole = 'vendedor' | 'gerente' | 'admin'
export type Priority = 'alta' | 'media' | 'baixa' | 'nao_avaliada'
export type CommercialStatus =
  | 'nao_contatado'
  | 'em_prospeccao'
  | 'em_qualificacao'
  | 'reuniao_agendada'
  | 'proposta_enviada'
  | 'em_negociacao'
  | 'cliente'
  | 'arquivado'
  | 'sem_interesse'
export type OpportunityStage =
  | 'prospeccao'
  | 'qualificacao'
  | 'diagnostico'
  | 'definicao_solucao'
  | 'proposta_enviada'
  | 'negociacao'
  | 'ganho'
  | 'perdido'
export type ApproachStatus =
  | 'planejado'
  | 'contatado'
  | 'reagendado'
  | 'nao_respondeu'
  | 'convertido'

export interface AppUser extends RecordModel {
  name: string
  email: string
  avatar: string
  role: UserRole
  active: boolean
}

export interface Company extends RecordModel {
  name: string
  cnpj: string
  segment: string
  annual_revenue: number
  main_contact_name: string
  main_contact_role: string
  phone: string
  email: string
  address: string
  fit_service: number
  pain_signal: number
  decision_access: number
  recent_activity: number
  score: number
  priority: Priority
  commercial_status: CommercialStatus
  next_step: string
  next_followup_date: string
  owner: string
  notes: string
  erp: string
  regulator: string
  bdo_structure: string
  partners: string
  linkedin: string
  commercial_signals: string
  proposal_history: string
  possible_duplicate: boolean
  duplicate_of: string
  archived: boolean
  expand?: { owner?: AppUser; duplicate_of?: Company }
}

export interface Contact extends RecordModel {
  company: string
  name: string
  role: string
  email: string
  phone: string
  linkedin: string
  is_primary: boolean
  notes: string
  status: 'ativo' | 'historico' | 'sem_cargo_atual'
  expand?: { company?: Company }
}

export interface Opportunity extends RecordModel {
  company: string
  title: string
  service_interest: string
  estimated_value: number
  revenue_type:
    | 'projeto_pontual'
    | 'retainer_mensal'
    | 'controladoria_terceirizada'
    | 'projeto_hibrido'
  stage: OpportunityStage
  owner: string
  probability: number
  close_date: string
  next_step: string
  next_followup_date: string
  flags: string[]
  notes: string
  stage_changed_at: string
  expand?: { owner?: AppUser; company?: Company }
}

export interface ScoreCriterion extends RecordModel {
  code: 'fit_service' | 'pain_signal' | 'decision_access' | 'recent_activity'
  label: string
  description: string
  order: number
  active: boolean
}

export interface ScoreSettings extends RecordModel {
  high_threshold: number
  medium_threshold: number
  low_threshold: number
}

export interface WeeklyProspecting extends RecordModel {
  week: string
  position: number
  company: string
  score_snapshot: number
  priority_snapshot: Priority
  main_trigger: string
  suggested_next_step: string
  seller: string
  planned_contact_date: string
  approach_status: ApproachStatus
  last_interaction_date: string
  contact_result: string
  next_action: string
  expand?: { company?: Company; seller?: AppUser }
}

export interface WeeklyGoal extends RecordModel {
  week: string
  seller: string
  target_contacts: number
  target_meetings: number
  expand?: { seller?: AppUser }
}
