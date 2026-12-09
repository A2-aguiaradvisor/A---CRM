import * as XLSX from 'xlsx'
import { suggestField } from './mapping'
import type { MappingSheet, MappingColumn } from './mapping'
import type { RowValues } from './types'

export interface ParsedWorkbook {
  sheetNames: string[]
  bySheet: Record<string, { values: RowValues[]; startRow: number }>
}

/** Lê o XLSX do usuário no cliente e devolve linhas cruas por aba. */
export function parseWorkbook(file: File): Promise<ParsedWorkbook> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo'))
    reader.onload = () => {
      try {
        const data = new Uint8Array(reader.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        const bySheet: Record<string, { values: RowValues[]; startRow: number }> = {}
        for (const name of workbook.SheetNames) {
          const sheet = workbook.Sheets[name]
          if (!sheet) continue
          const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
            header: 1,
            raw: false,
            defval: '',
          })
          // localiza a linha de cabeçalho (primeira linha com >= 2 células preenchidas)
          let headerIndex = 0
          for (let i = 0; i < Math.min(matrix.length, 10); i++) {
            const filled = (matrix[i] || []).filter(
              (cell) => String(cell ?? '').trim() !== '',
            ).length
            if (filled >= 2) {
              headerIndex = i
              break
            }
          }
          const headers = (matrix[headerIndex] || []).map((cell, index) => {
            const label = String(cell ?? '').trim()
            return label || `Coluna ${index + 1}`
          })
          const values: RowValues[] = []
          for (let r = headerIndex + 1; r < matrix.length; r++) {
            const row = matrix[r] || []
            const item: RowValues = {}
            for (let c = 0; c < headers.length; c++) item[headers[c]] = row[c] ?? ''
            values.push(item)
          }
          bySheet[name] = { values, startRow: headerIndex + 2 }
        }
        resolve({ sheetNames: workbook.SheetNames, bySheet })
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)))
      }
    }
    reader.readAsArrayBuffer(file)
  })
}

/** Constrói o mapeamento inicial de colunas por aba com sugestão automática. */
export function buildInitialMapping(sheet: string, headers: string[]): MappingSheet {
  const columns: MappingColumn[] = headers.map((column) => ({
    column,
    field: suggestField(sheet, column),
  }))
  return { sheet, columns }
}
