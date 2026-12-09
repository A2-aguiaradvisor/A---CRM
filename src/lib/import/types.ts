export interface SheetField {
  value: string
  sourceColumn: string
}

export type RowValues = Record<string, unknown>

export interface CompanyRow {
  row: number
  name: string
  cnpj: string
  segment: string
  annual_revenue: number
  main_contact_name: string
  main_contact_role: string
  phone: string
  email: string
  address: string
  erp: string
  regulator: string
  bdo_structure: string
  partners: string
  linkedin: string
  commercial_signals: string
  proposal_history: string
  notes: string
  fit_service: number
  pain_signal: number
  decision_access: number
  recent_activity: number
  raw: RowValues
}

export interface ContactRow {
  row: number
  companyName: string
  name: string
  role: string
  email: string
  phone: string
  linkedin: string
  notes: string
  raw: RowValues
}

export interface CriterionRow {
  row: number
  code: string
  label: string
  description: string
  order: number
  active: boolean
  raw: RowValues
}

export interface RankingRow {
  row: number
  week: string
  position: number
  companyName: string
  main_trigger: string
  suggested_next_step: string
  sellerName: string
  planned_contact_date: string
  approach_status: string
  raw: RowValues
}

export type DuplicateKind = 'cnpj_banco' | 'cnpj_arquivo' | 'nome_banco' | 'nome_arquivo'

export interface DuplicateCase {
  kind: DuplicateKind
  /** id do registro existente no banco (quando kind = *_banco) */
  existingId?: string
  existingName?: string
  existingCnpj?: string
  /** índice na lista de linhas importadas da empresa */
  rowIndex: number
  rowName: string
  rowCnpj: string
  similarity?: number
  /** manter ambos | substituir (sobrescrever existente) | ignorar */
  resolution: 'ambos' | 'substituir' | 'ignorar'
}

export interface RowIssue {
  row: number
  message: string
}

export interface SheetAnalysis {
  readRows: number
  emptyRows: number
  validRows: number
  issues: RowIssue[]
}

export interface CompanyAnalysis extends SheetAnalysis {
  rows: CompanyRow[]
  duplicates: DuplicateCase[]
}

export interface ContactAnalysis extends SheetAnalysis {
  rows: ContactRow[]
  unmatchedCompanies: { row: number; companyName: string }[]
}

export interface CriterionAnalysis extends SheetAnalysis {
  rows: CriterionRow[]
  /** códigos que já existem no banco e serão sobrescritos com confirmação */
  conflictingCodes: { code: string; existingLabel: string }[]
}

export interface RankingAnalysis extends SheetAnalysis {
  rows: RankingRow[]
  unmatchedCompanies: { row: number; companyName: string }[]
  unknownSellers: { row: number; sellerName: string }[]
}

export interface ImportReport {
  companies: { imported: number; replaced: number; ignored: number; failed: number }
  contacts: { imported: number; linked: number; unlinked: number; failed: number }
  criteria: { imported: number; updated: number; failed: number }
  ranking: { imported: number; skipped: number; failed: number }
  errors: string[]
}
