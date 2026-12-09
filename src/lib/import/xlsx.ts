import * as XLSX from 'xlsx'
import { suggestField } from './mapping'
import type { MappingSheet, MappingColumn } from './mapping'
import type { RowValues } from './types'

export interface ParsedWorkbook {
  sheetNames: string[]
  bySheet: Record<
    string,
    { headers: string[]; values: RowValues[]; startRow: number; error?: string }
  >
}

/** Lê o XLSX do usuário no cliente e devolve cabeçalhos e linhas cruas por aba. */
export function parseWorkbook(file: File): Promise<ParsedWorkbook> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo'))
    reader.onload = () => {
      try {
        const data = new Uint8Array(reader.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        if (workbook.SheetNames.length === 0) {
          throw new Error('O arquivo não contém nenhuma aba legível.')
        }
        const bySheet: ParsedWorkbook['bySheet'] = {}
        for (const name of workbook.SheetNames) {
          // nomes de aba podem conter acentos, parênteses e o caractere ² (A²);
          // a chave é usada verbatim — nenhuma normalização pode ocorrer aqui
          try {
            bySheet[name] = readSheet(workbook.Sheets[name])
          } catch (err) {
            bySheet[name] = {
              headers: [],
              values: [],
              startRow: 1,
              error: err instanceof Error ? err.message : String(err),
            }
          }
        }
        resolve({ sheetNames: workbook.SheetNames, bySheet })
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)))
      }
    }
    reader.readAsArrayBuffer(file)
  })
}

/** Lê uma aba: localiza a linha de cabeçalho e devolve cabeçalhos + linhas de dados. */
function readSheet(sheet: XLSX.WorkSheet | undefined): {
  headers: string[]
  values: RowValues[]
  startRow: number
} {
  if (!sheet) throw new Error('Aba não encontrada no arquivo')
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  })
  // localiza a linha de cabeçalho (primeira linha com >= 2 células preenchidas,
  // dentro das 10 primeiras linhas — tolera título/mesclagem acima do cabeçalho)
  let headerIndex = 0
  for (let i = 0; i < Math.min(matrix.length, 10); i++) {
    const filled = (matrix[i] || []).filter((cell) => String(cell ?? '').trim() !== '').length
    if (filled >= 2) {
      headerIndex = i
      break
    }
  }
  const rawHeaders = matrix[headerIndex] || []
  // células mescladas repetem o valor só na primeira célula do intervalo —
  // preenche os vazios seguintes com o último rótulo visto e desambigua duplicados
  const headers: string[] = []
  const seen = new Map<string, number>()
  let lastLabel = ''
  for (let c = 0; c < rawHeaders.length; c++) {
    const label = String(rawHeaders[c] ?? '').trim()
    if (label) lastLabel = label
    const base = label || (lastLabel ? `${lastLabel} (cont.)` : `Coluna ${c + 1}`)
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    headers.push(count === 0 ? base : `${base} (${count + 1})`)
  }
  if (headers.every((h) => /^Coluna \d+$/.test(h))) {
    throw new Error(
      'Não foi possível identificar o cabeçalho desta aba (nenhuma coluna nomeada encontrada).',
    )
  }
  const values: RowValues[] = []
  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const row = matrix[r] || []
    // ignora linhas totalmente em branco (ex.: separador após o título)
    const hasContent = row.some((cell) => String(cell ?? '').trim() !== '')
    if (!hasContent) continue
    const item: RowValues = {}
    for (let c = 0; c < headers.length; c++) item[headers[c]] = row[c] ?? ''
    values.push(item)
  }
  return { headers, values, startRow: headerIndex + 2 }
}

/** Constrói o mapeamento inicial de colunas por aba com sugestão automática. */
export function buildInitialMapping(sheet: string, headers: string[]): MappingSheet {
  const columns: MappingColumn[] = headers.map((column) => ({
    column,
    field: suggestField(sheet, column),
  }))
  return { sheet, columns }
}

/** Cabeçalhos da aba, conforme lidos no parse (para montar o mapeamento). */
export function headersOf(workbook: ParsedWorkbook, sheet: string): string[] {
  return workbook.bySheet[sheet]?.headers ?? []
}
