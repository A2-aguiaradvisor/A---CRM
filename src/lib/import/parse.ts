import type {
  CompanyRow,
  ContactRow,
  CriterionRow,
  RankingRow,
  RowValues,
  SheetAnalysis,
} from './types'

/** Mantém apenas dígitos (CNPJ, telefone). */
export const digits = (value: unknown): string => String(value ?? '').replace(/\D/g, '')

export const clean = (value: unknown): string => String(value ?? '').trim()

export function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') return isFinite(value) ? value : 0
  let text = String(value).trim()
  const negative = text.startsWith('-')
  text = text.replace(/[^\d,.-]/g, '')
  if (text.includes(',') && text.includes('.')) text = text.replace(/\./g, '').replace(',', '.')
  else if (text.includes(',')) text = text.replace(',', '.')
  const parsed = Number(text)
  if (!isFinite(parsed)) return 0
  return negative ? -parsed : parsed
}

/** Linha vazia = todas as células em branco (contagem que o usuário espera ver). */
export function isEmptyRow(values: RowValues): boolean {
  return Object.values(values).every((value) => clean(value) === '')
}

export function isValidCnpj(value: string): boolean {
  if (value.length !== 14) return false
  if (/^(\d)\1{13}$/.test(value)) return false
  const calc = (base: string) => {
    let weight = base.length - 7
    let sum = 0
    for (let i = 0; i < base.length; i++) {
      sum += Number(base[i]) * weight--
      if (weight < 2) weight = 9
    }
    const rest = sum % 11
    return rest < 2 ? 0 : 11 - rest
  }
  const d1 = calc(value.slice(0, 12))
  const d2 = calc(value.slice(0, 12) + d1)
  return value.slice(12) === `${d1}${d2}`
}

export function normalizeName(value: string): string {
  return clean(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(sa|s\/a|s\.a|ltda|eireli|me|mei|epp)\b/gi, ' ')
    .replace(/[^a-z0-9]/g, '')
}

export function similarity(a: string, b: string): number {
  const x = normalizeName(a)
  const y = normalizeName(b)
  if (!x || !y) return 0
  const previous: number[] = []
  const current: number[] = []
  for (let j = 0; j <= y.length; j++) previous[j] = j
  for (let i = 1; i <= x.length; i++) {
    current[0] = i
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost)
    }
    for (let j = 0; j <= y.length; j++) previous[j] = current[j]
  }
  return 1 - previous[y.length] / Math.max(x.length, y.length)
}

export function formatDateBR(value: unknown): string {
  const raw = clean(value)
  if (!raw) return ''
  // serial do Excel (xlsx com raw:false já vem string, mas por segurança)
  if (typeof value === 'number' && value > 20000 && value < 60000) {
    const date = new Date(Date.UTC(1899, 11, 30) as unknown as number)
    date.setUTCDate(date.getUTCDate() + value)
    return date.toISOString().slice(0, 10)
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  const match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/)
  if (match) {
    const [, d, m, y] = match
    const year = y.length === 2 ? `20${y}` : y
    return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  return ''
}

export function baseAnalysis<T>(rows: T[], all: RowValues[]): SheetAnalysis {
  const emptyRows = all.filter(isEmptyRow).length
  return {
    readRows: all.length,
    emptyRows,
    validRows: rows.length,
    issues: [],
  }
}

export function buildCompanyRow(
  rowNumber: number,
  values: RowValues,
  mapping: Record<string, string>,
): CompanyRow {
  const get = (field: string) => {
    const column = mapping[field]
    return column ? values[column] : ''
  }
  const scoreNumber = (field: string): number => {
    const raw = toNumber(get(field))
    return raw >= 1 && raw <= 5 ? raw : 0
  }
  const revenue = toNumber(get('annual_revenue'))
  const isProposalValue = /proposta/i.test(String(mapping['annual_revenue'] ?? ''))
  return {
    row: rowNumber,
    name: clean(get('name')),
    cnpj: digits(get('cnpj')),
    segment: clean(get('segment')),
    annual_revenue: isProposalValue ? 0 : revenue,
    main_contact_name: clean(get('main_contact_name')),
    main_contact_role: clean(get('main_contact_role')),
    phone: clean(get('phone')),
    email: clean(get('email')),
    address: clean(get('address')),
    erp: clean(get('erp')),
    regulator: clean(get('regulator')),
    bdo_structure: clean(get('bdo_structure')),
    partners: clean(get('partners')),
    linkedin: clean(get('linkedin')),
    commercial_signals: clean(get('commercial_signals')),
    proposal_history: clean(get('proposal_history')),
    notes: clean(get('notes')),
    fit_service: scoreNumber('fit_service'),
    pain_signal: scoreNumber('pain_signal'),
    decision_access: scoreNumber('decision_access'),
    recent_activity: scoreNumber('recent_activity'),
    raw: values,
  }
}

export function buildContactRow(
  rowNumber: number,
  values: RowValues,
  mapping: Record<string, string>,
): ContactRow {
  const get = (field: string) => {
    const column = mapping[field]
    return column ? values[column] : ''
  }
  return {
    row: rowNumber,
    companyName: clean(get('companyName')),
    name: clean(get('name')),
    role: clean(get('role')),
    email: clean(get('email')),
    phone: clean(get('phone')),
    linkedin: clean(get('linkedin')),
    notes: clean(get('notes')),
    raw: values,
  }
}

export function buildCriterionRow(
  rowNumber: number,
  values: RowValues,
  mapping: Record<string, string>,
): CriterionRow {
  const get = (field: string) => {
    const column = mapping[field]
    return column ? values[column] : ''
  }
  const slug = (value: string) =>
    normalizeName(value)
      .slice(0, 40)
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '') || `criterio_${rowNumber}`
  const active = clean(get('active')).toLowerCase()
  return {
    row: rowNumber,
    code: clean(get('code')) || slug(clean(get('label'))),
    label: clean(get('label')),
    description: clean(get('description')),
    order: toNumber(get('order')) || rowNumber,
    active:
      active === '' ||
      active === 'sim' ||
      active === 'true' ||
      active === 'ativo' ||
      active === '1',
    raw: values,
  }
}

export function buildRankingRow(
  rowNumber: number,
  values: RowValues,
  mapping: Record<string, string>,
): RankingRow {
  const get = (field: string) => {
    const column = mapping[field]
    return column ? values[column] : ''
  }
  const status = normalizeName(clean(get('approach_status')))
  const statusMap: Record<string, string> = {
    planejado: 'planejado',
    contatado: 'contatado',
    reagendado: 'reagendado',
    naorespondeu: 'nao_respondeu',
    convertido: 'convertido',
  }
  return {
    row: rowNumber,
    week: formatDateBR(get('week')),
    position: toNumber(get('position')) || rowNumber,
    companyName: clean(get('companyName')),
    main_trigger: clean(get('main_trigger')),
    suggested_next_step: clean(get('suggested_next_step')),
    sellerName: clean(get('sellerName')),
    planned_contact_date: formatDateBR(get('planned_contact_date')),
    approach_status: statusMap[status] || 'planejado',
    raw: values,
  }
}
