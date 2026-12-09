import pb from '@/lib/pocketbase/client'
import type {
  CompanyRow,
  CompanyAnalysis,
  ContactAnalysis,
  CriterionAnalysis,
  RankingAnalysis,
  ImportReport,
  DuplicateCase,
} from './types'

function rowKey(row: { row: number }, prefix: string): string {
  return `${prefix}:${row.row}`
}

export interface ProgressState {
  step: string
  done: number
  total: number
}

/** Linha de empresa enviada ao hook de importação (com marcações de duplicidade). */
export interface BatchCompanyRow extends Record<string, unknown> {
  _key: string
  _row: number
  _action?: string
  _existing_id?: string
}

export type ProgressCallback = (state: ProgressState) => void

async function post<T>(path: string, body: unknown): Promise<T> {
  return pb.send<T>(path, { method: 'POST', body })
}

/** Envia as empresas em lotes, reportando progresso. Falha parcial não interrompe os outros lotes. */
export async function importCompanies(
  analysis: CompanyAnalysis,
  duplicates: DuplicateCase[],
  existingCompanies: { id: string; name: string; cnpj: string }[],
  onProgress: ProgressCallback,
): Promise<ImportReport['companies'] & { errors: string[]; idMap: Record<string, string> }> {
  const result = {
    imported: 0,
    replaced: 0,
    ignored: 0,
    failed: 0,
    errors: [],
    idMap: {} as Record<string, string>,
  }
  const BATCH = 100
  const duplicateByRow = new Map<number, DuplicateCase[]>()
  for (const item of duplicates) {
    const list = duplicateByRow.get(item.rowIndex) ?? []
    list.push(item)
    duplicateByRow.set(item.rowIndex, list)
  }

  const allRows = analysis.rows
  const total = allRows.length
  let done = 0

  for (let start = 0; start < total; start += BATCH) {
    const slice = allRows.slice(start, start + BATCH)

    const rows = slice.map((row): BatchCompanyRow => {
      const key = rowKey(row, 'company')
      return {
        _key: key,
        _row: row.row,
        name: row.name,
        cnpj: row.cnpj,
        segment: row.segment,
        annual_revenue: row.annual_revenue,
        main_contact_name: row.main_contact_name,
        main_contact_role: row.main_contact_role,
        phone: row.phone,
        email: row.email,
        address: row.address,
        erp: row.erp,
        regulator: row.regulator,
        bdo_structure: row.bdo_structure,
        partners: row.partners,
        linkedin: row.linkedin,
        commercial_signals: row.commercial_signals,
        proposal_history: row.proposal_history,
        notes: row.notes,
        fit_service: row.fit_service || undefined,
        pain_signal: row.pain_signal || undefined,
        decision_access: row.decision_access || undefined,
        recent_activity: row.recent_activity || undefined,
      }
    })
    for (let i = 0; i < slice.length; i++) {
      const key = rows[i]._key
      const cases = duplicateByRow.get(start + i) ?? []
      for (const item of cases) {
        if (item.existingId) rows[i]._existing_id = item.existingId
        rows[i]._action =
          item.resolution === 'substituir'
            ? 'replace'
            : item.resolution === 'ignorar'
              ? 'skip'
              : 'create'
      }
    }

    try {
      const response = await post<{
        imported: number
        replaced: number
        ignored: number
        failed: number
        errors: string[]
        idMap: Record<string, string>
      }>('/backend/v1/import/companies', { rows })
      result.imported += response.imported
      result.replaced += response.replaced
      result.ignored += response.ignored
      result.failed += response.failed
      result.errors.push(...response.errors)
      Object.assign(result.idMap, response.idMap)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      result.failed += slice.length
      result.errors.push(`Lote ${Math.floor(start / BATCH) + 1}: ${message}`)
    }
    done += slice.length
    onProgress({ step: 'Empresas', done, total })
  }

  return result
}

export async function importContacts(
  analysis: ContactAnalysis,
  companyIdByName: Map<string, string>,
  onProgress: ProgressCallback,
): Promise<ImportReport['contacts'] & { errors: string[] }> {
  const result = { imported: 0, linked: 0, unlinked: 0, failed: 0, errors: [] }
  const BATCH = 200
  const total = analysis.rows.length
  let done = 0

  for (let start = 0; start < total; start += BATCH) {
    const slice = analysis.rows.slice(start, start + BATCH)
    const rows = slice.map((row) => ({
      _key: rowKey(row, 'contact'),
      _row: row.row,
      name: row.name,
      role: row.role,
      email: row.email,
      phone: row.phone,
      linkedin: row.linkedin,
      notes: row.notes,
    }))
    const companyMap: Record<string, string> = {}
    for (let i = 0; i < slice.length; i++) {
      const id = companyIdByName.get(normalize(slice[i].companyName))
      if (id) companyMap[rows[i]._key] = id
    }
    try {
      const response = await post<{
        imported: number
        linked: number
        unlinked: number
        failed: number
        errors: string[]
      }>('/backend/v1/import/contacts', { rows, company_map: companyMap })
      result.imported += response.imported
      result.linked += response.linked
      result.unlinked += response.unlinked
      result.failed += response.failed
      result.errors.push(...response.errors)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      result.failed += slice.length
      result.errors.push(`Lote de contatos: ${message}`)
    }
    done += slice.length
    onProgress({ step: 'Contatos', done, total })
  }
  return result
}

export async function importCriteria(
  analysis: CriterionAnalysis,
  overwrite: boolean,
  onProgress?: ProgressCallback,
): Promise<ImportReport['criteria'] & { errors: string[] }> {
  onProgress?.({ step: 'Critérios', done: 0, total: analysis.rows.length })
  const rows = analysis.rows.map((row) => ({
    _row: row.row,
    code: row.code,
    label: row.label,
    description: row.description,
    order: row.order,
    active: row.active,
  }))
  try {
    const response = await post<{
      imported: number
      updated: number
      failed: number
      errors: string[]
    }>('/backend/v1/import/criteria', {
      rows,
      overwrite_codes: overwrite ? analysis.conflictingCodes.map((item) => item.code) : [],
    })
    return { ...response }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { imported: 0, updated: 0, failed: rows.length, errors: [`Critérios: ${message}`] }
  }
}

export async function importRanking(
  analysis: RankingAnalysis,
  companyIdByName: Map<string, string>,
  sellerIdByName: Map<string, string>,
  fallbackSellerId: string,
  onProgress: ProgressCallback,
): Promise<ImportReport['ranking'] & { errors: string[] }> {
  const result = { imported: 0, skipped: 0, failed: 0, errors: [] }
  const BATCH = 200
  const total = analysis.rows.length
  let done = 0
  for (let start = 0; start < total; start += BATCH) {
    const slice = analysis.rows.slice(start, start + BATCH)
    const rows = slice.map((row) => ({
      _key: rowKey(row, 'rank'),
      _row: row.row,
      week: row.week,
      position: row.position,
      main_trigger: row.main_trigger,
      suggested_next_step: row.suggested_next_step,
      planned_contact_date: row.planned_contact_date,
      approach_status: row.approach_status,
    }))
    const companyMap: Record<string, string> = {}
    const sellerMap: Record<string, string> = {}
    for (let i = 0; i < slice.length; i++) {
      const companyId = companyIdByName.get(normalize(slice[i].companyName))
      if (companyId) companyMap[rows[i]._key] = companyId
      const sellerKey = slice[i].sellerName.toLowerCase()
      const sellerId = sellerIdByName.get(sellerKey) ?? fallbackSellerId
      sellerMap[rows[i]._key] = sellerId
    }
    try {
      const response = await post<{
        imported: number
        skipped: number
        failed: number
        errors: string[]
      }>('/backend/v1/import/ranking', { rows, company_map: companyMap, seller_map: sellerMap })
      result.imported += response.imported
      result.skipped += response.skipped
      result.failed += response.failed
      result.errors.push(...response.errors)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      result.failed += slice.length
      result.errors.push(`Lote de ranking: ${message}`)
    }
    done += slice.length
    onProgress({ step: 'Ranking semanal', done, total })
  }
  return result
}

export async function archiveSampleCompanies(ids: string[]): Promise<number> {
  const response = await post<{ archived: number }>('/backend/v1/import/archive-samples', { ids })
  return response.archived
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}
