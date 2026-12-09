import type {
  CompanyRow,
  ContactRow,
  CriterionRow,
  DuplicateCase,
  RankingRow,
  RowValues,
  SheetAnalysis,
} from './types'
import {
  baseAnalysis,
  buildCompanyRow,
  buildContactRow,
  buildCriterionRow,
  buildRankingRow,
  digits,
  isEmptyRow,
  isValidCnpj,
  similarity,
} from './parse'
import type { MappingSheet } from './mapping'
import type { ParsedWorkbook } from './xlsx'
import type { CompanyAnalysis, ContactAnalysis, CriterionAnalysis, RankingAnalysis } from './types'

const SIMILARITY_THRESHOLD = 0.82

interface ExistingCompany {
  id: string
  name: string
  cnpj: string
}

function mappingToRecord(sheet: MappingSheet): Record<string, string> {
  const map: Record<string, string> = {}
  for (const column of sheet.columns) {
    if (column.field) map[column.field] = column.column
  }
  return map
}

export function analyzeCompanies(
  values: RowValues[],
  startRow: number,
  mapping: MappingSheet,
  existing: ExistingCompany[],
): { rows: CompanyRow[]; analysis: SheetAnalysis; duplicates: DuplicateCase[] } {
  const map = mappingToRecord(mapping)
  const rows: CompanyRow[] = []
  const issues: { row: number; message: string }[] = []
  const byCnpj = new Map<string, number>()
  const byName = new Map<string, number>()

  for (let i = 0; i < values.length; i++) {
    const rowNumber = startRow + i
    if (isEmptyRow(values[i])) continue
    const row = buildCompanyRow(rowNumber, values[i], map)
    if (!row.name && !row.cnpj) {
      issues.push({ row: rowNumber, message: 'Linha sem nome e sem CNPJ' })
      continue
    }
    if (!row.name) {
      issues.push({ row: rowNumber, message: 'Nome da empresa obrigatório' })
      continue
    }
    if (row.cnpj && !isValidCnpj(row.cnpj)) {
      issues.push({ row: rowNumber, message: `CNPJ inválido: ${row.cnpj}` })
      continue
    }
    if (row.cnpj && byCnpj.has(row.cnpj)) {
      issues.push({
        row: rowNumber,
        message: `CNPJ repetido no arquivo (linha ${byCnpj.get(row.cnpj)})`,
      })
      continue
    }
    const normName = row.name.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (byName.has(normName) && !row.cnpj) {
      issues.push({
        row: rowNumber,
        message: `Nome repetido no arquivo (linha ${byName.get(normName)})`,
      })
      continue
    }
    if (row.cnpj) byCnpj.set(row.cnpj, rowNumber)
    byName.set(normName, rowNumber)
    rows.push(row)
  }

  const duplicates: DuplicateCase[] = []
  const seen = new Set<string>()
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (row.cnpj) {
      for (const candidate of existing) {
        if (candidate.cnpj === row.cnpj && !seen.has(`cnpj:${row.cnpj}:${candidate.id}`)) {
          seen.add(`cnpj:${row.cnpj}:${candidate.id}`)
          duplicates.push({
            kind: 'cnpj_banco',
            existingId: candidate.id,
            existingName: candidate.name,
            existingCnpj: candidate.cnpj,
            rowIndex: i,
            rowName: row.name,
            rowCnpj: row.cnpj,
            resolution: 'ignorar',
          })
        }
      }
    } else {
      for (const candidate of existing) {
        if (candidate.cnpj) continue
        const value = similarity(row.name, candidate.name)
        if (value >= SIMILARITY_THRESHOLD && !seen.has(`nome:${i}:${candidate.id}`)) {
          seen.add(`nome:${i}:${candidate.id}`)
          duplicates.push({
            kind: 'nome_banco',
            existingId: candidate.id,
            existingName: candidate.name,
            existingCnpj: candidate.cnpj,
            rowIndex: i,
            rowName: row.name,
            rowCnpj: '',
            similarity: value,
            resolution: 'ignorar',
          })
        }
      }
      for (let j = 0; j < rows.length; j++) {
        if (j === i || rows[j].cnpj) continue
        const value = similarity(row.name, rows[j].name)
        if (value >= SIMILARITY_THRESHOLD && value > (similarity(rows[j].name, row.name) ?? 0)) {
          duplicates.push({
            kind: 'nome_arquivo',
            rowIndex: i,
            rowName: row.name,
            rowCnpj: '',
            existingName: rows[j].name,
            similarity: value,
            resolution: 'ignorar',
          })
        }
      }
    }
  }

  return { rows, analysis: baseAnalysis(rows, values), duplicates }
}

export function analyzeContacts(
  values: RowValues[],
  startRow: number,
  mapping: MappingSheet,
  companyIndex: Map<string, string>,
): { rows: ContactRow[]; analysis: SheetAnalysis } {
  const map = mappingToRecord(mapping)
  const rows: ContactRow[] = []
  const issues: { row: number; message: string }[] = []
  for (let i = 0; i < values.length; i++) {
    const rowNumber = startRow + i
    if (isEmptyRow(values[i])) continue
    const row = buildContactRow(rowNumber, values[i], map)
    if (!row.name) {
      issues.push({ row: rowNumber, message: 'Contato sem nome' })
      continue
    }
    rows.push(row)
  }
  return { rows, analysis: baseAnalysis(rows, values) }
}

export function analyzeCriteria(
  values: RowValues[],
  startRow: number,
  mapping: MappingSheet,
  existing: { code: string; label: string }[],
): {
  rows: CriterionRow[]
  analysis: SheetAnalysis
  conflictingCodes: { code: string; existingLabel: string }[]
} {
  const map = mappingToRecord(mapping)
  const rows: CriterionRow[] = []
  const issues: { row: number; message: string }[] = []
  for (let i = 0; i < values.length; i++) {
    const rowNumber = startRow + i
    if (isEmptyRow(values[i])) continue
    const row = buildCriterionRow(rowNumber, values[i], map)
    if (!row.label && !row.code) {
      issues.push({ row: rowNumber, message: 'Critério sem rótulo e sem código' })
      continue
    }
    if (!row.label) row.label = row.code
    rows.push(row)
  }
  const conflictingCodes = rows
    .filter((row) => existing.some((item) => item.code.toLowerCase() === row.code.toLowerCase()))
    .map((row) => ({
      code: row.code,
      existingLabel: existing.find((item) => item.code.toLowerCase() === row.code.toLowerCase())!
        .label,
    }))
  return { rows, analysis: baseAnalysis(rows, values), conflictingCodes }
}

export function analyzeRanking(
  values: RowValues[],
  startRow: number,
  mapping: MappingSheet,
  companyIndex: Map<string, string>,
  sellerIndex: Map<string, string>,
): {
  rows: RankingRow[]
  analysis: SheetAnalysis
  unmatchedCompanies: { row: number; companyName: string }[]
  unknownSellers: { row: number; sellerName: string }[]
} {
  const map = mappingToRecord(mapping)
  const rows: RankingRow[] = []
  const issues: { row: number; message: string }[] = []
  const unmatchedCompanies: { row: number; companyName: string }[] = []
  const unknownSellers: { row: number; sellerName: string }[] = []
  for (let i = 0; i < values.length; i++) {
    const rowNumber = startRow + i
    if (isEmptyRow(values[i])) continue
    const row = buildRankingRow(rowNumber, values[i], map)
    if (!row.companyName) {
      issues.push({ row: rowNumber, message: 'Linha sem empresa' })
      continue
    }
    if (!companyIndex.has(row.companyName.toLowerCase().replace(/[^a-z0-9]/g, ''))) {
      unmatchedCompanies.push({ row: rowNumber, companyName: row.companyName })
    }
    if (row.sellerName && !sellerIndex.has(row.sellerName.toLowerCase())) {
      unknownSellers.push({ row: rowNumber, sellerName: row.sellerName })
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.week)) {
      issues.push({ row: rowNumber, message: `Semana inválida: ${row.week || 'vazia'}` })
      continue
    }
    rows.push(row)
  }
  return { rows, analysis: baseAnalysis(rows, values), unmatchedCompanies, unknownSellers }
}

export function analyzeAll(
  workbook: ParsedWorkbook,
  mappings: Record<string, MappingSheet>,
  existingCompanies: ExistingCompany[],
): {
  companies?: CompanyAnalysis
  contacts?: ContactAnalysis
  criteria?: CriterionAnalysis
  ranking?: RankingAnalysis
} {
  const result: {
    companies?: CompanyAnalysis
    contacts?: ContactAnalysis
    criteria?: CriterionAnalysis
    ranking?: RankingAnalysis
  } = {}

  const sheetFor = (prefix: string) =>
    workbook.sheetNames.find((name) => name.toLowerCase().includes(prefix.toLowerCase()))

  const companySheet = sheetFor('Base de Leads')
  const contactSheet = workbook.sheetNames.find((name) => name.toLowerCase().includes('contato'))
  const criterionSheet = workbook.sheetNames.find((name) => name.toLowerCase().includes('crit'))
  const rankingSheet = workbook.sheetNames.find((name) => name.toLowerCase().includes('ranking'))

  if (companySheet && mappings[companySheet]) {
    const sheet = workbook.bySheet[companySheet]
    const mapping = mappings[companySheet]
    const built = analyzeCompanies(sheet.values, sheet.startRow, mapping, existingCompanies)
    result.companies = {
      ...built.analysis,
      rows: built.rows,
      duplicates: built.duplicates,
    }
  }

  if (contactSheet && mappings[contactSheet]) {
    const sheet = workbook.bySheet[contactSheet]
    const built = analyzeContacts(sheet.values, sheet.startRow, mappings[contactSheet], new Map())
    result.contacts = { ...built.analysis, rows: built.rows, unmatchedCompanies: [] }
  }

  if (criterionSheet && mappings[criterionSheet]) {
    const sheet = workbook.bySheet[criterionSheet]
    const built = analyzeCriteria(sheet.values, sheet.startRow, mappings[criterionSheet], [])
    result.criteria = {
      ...built.analysis,
      rows: built.rows,
      conflictingCodes: built.conflictingCodes,
    }
  }

  if (rankingSheet && mappings[rankingSheet]) {
    const sheet = workbook.bySheet[rankingSheet]
    const built = analyzeRanking(
      sheet.values,
      sheet.startRow,
      mappings[rankingSheet],
      new Map(),
      new Map(),
    )
    result.ranking = {
      ...built.analysis,
      rows: built.rows,
      unmatchedCompanies: built.unmatchedCompanies,
      unknownSellers: built.unknownSellers,
    }
  }

  return result
}

export { digits }
