import { useMemo, useState, useCallback } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { toast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import type {
  CompanyAnalysis,
  ContactAnalysis,
  CriterionAnalysis,
  RankingAnalysis,
  DuplicateCase,
  ImportReport,
} from '@/lib/import/types'
import type { MappingSheet } from '@/lib/import/mapping'
import {
  COMPANY_FIELD_LABELS,
  CONTACT_FIELD_LABELS,
  CRITERION_FIELD_LABELS,
  RANKING_FIELD_LABELS,
} from '@/lib/import/mapping'
import type { ParsedWorkbook } from '@/lib/import/xlsx'

export interface ImportWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 1..6 */
  step: number
  onStepChange: (step: number) => void
  workbook: ParsedWorkbook | null
  onWorkbookChange: (wb: ParsedWorkbook | null) => void
  mappings: Record<string, MappingSheet>
  onMappingsChange: (m: Record<string, MappingSheet>) => void
  analyses: {
    companies?: CompanyAnalysis
    contacts?: ContactAnalysis
    criteria?: CriterionAnalysis
    ranking?: RankingAnalysis
  } | null
  onAnalysesChange: (a: ImportWizardProps['analyses']) => void
  duplicates: DuplicateCase[]
  onDuplicatesChange: (d: DuplicateCase[]) => void
  onImport: () => Promise<void>
  importing: boolean
  progress: { step: string; done: number; total: number } | null
  report: ImportReport | null
  onExportReport: () => void
  onReset: () => void
}

const STEPS = [
  'Arquivo',
  'Abas',
  'Mapeamento',
  'Pré-visualização',
  'Duplicidades',
  'Importação',
  'Relatório',
]

export function ImportWizard(props: ImportWizardProps) {
  const {
    open,
    onOpenChange,
    step,
    onStepChange,
    workbook,
    onWorkbookChange,
    mappings,
    onMappingsChange,
    analyses,
    onAnalysesChange,
    duplicates,
    onDuplicatesChange,
    onImport,
    importing,
    progress,
    report,
    onExportReport,
    onReset,
  } = props

  const [fileName, setFileName] = useState('')
  const [dragOver, setDragOver] = useState(false)

  const handleFile = useCallback(
    async (file: File) => {
      const { parseWorkbook } = await import('@/lib/import/xlsx')
      try {
        const wb = await parseWorkbook(file)
        if (wb.sheetNames.length === 0) {
          toast({
            title: 'Planilha sem abas',
            description: 'O arquivo não contém nenhuma aba legível.',
            variant: 'destructive',
          })
          return
        }
        setFileName(file.name)
        onWorkbookChange(wb)
        onStepChange(2)
      } catch (err) {
        toast({
          title: 'Erro ao ler planilha',
          description: err instanceof Error ? err.message : String(err),
          variant: 'destructive',
        })
      }
    },
    [onWorkbookChange, onStepChange],
  )

  const setMapping = (sheet: string, column: string, field: string) => {
    const next = { ...mappings }
    const current = next[sheet] ?? { sheet, columns: [] }
    next[sheet] = {
      ...current,
      columns: current.columns.map((c) => (c.column === column ? { ...c, field } : c)),
    }
    onMappingsChange(next)
  }

  const resolveDuplicate = (index: number, resolution: DuplicateCase['resolution']) => {
    const next = duplicates.map((item, i) => (i === index ? { ...item, resolution } : item))
    onDuplicatesChange(next)
  }

  const bulkResolve = (kind: DuplicateCase['kind'], resolution: DuplicateCase['resolution']) => {
    onDuplicatesChange(
      duplicates.map((item) => (item.kind === kind ? { ...item, resolution } : item)),
    )
  }

  const fieldLabels = (sheet: string) => {
    if (sheet === 'Base de Leads') return COMPANY_FIELD_LABELS
    if (sheet.startsWith('Contatos')) return CONTACT_FIELD_LABELS
    if (sheet.startsWith('Critérios')) return CRITERION_FIELD_LABELS
    if (sheet.startsWith('Ranking')) return RANKING_FIELD_LABELS
    return {}
  }

  const totalRows = useMemo(() => {
    if (!analyses) return 0
    return (
      (analyses.companies?.validRows ?? 0) +
      (analyses.contacts?.validRows ?? 0) +
      (analyses.criteria?.validRows ?? 0) +
      (analyses.ranking?.validRows ?? 0)
    )
  }, [analyses])

  const pendingDuplicates = duplicates.filter(
    (d) => d.resolution === 'ignorar' && d.kind !== 'nome_arquivo',
  ).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92dvh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar planilha comercial</DialogTitle>
          <DialogDescription>
            Assistentes em 7 etapas: arquivo → abas → mapeamento → pré-visualização → duplicidades →
            importação → relatório.
          </DialogDescription>
        </DialogHeader>

        {/* Passos */}
        <div className="flex flex-wrap gap-1.5 py-1">
          {STEPS.map((label, index) => {
            const value = index + 1
            return (
              <Badge
                key={label}
                variant={step === value ? 'default' : step > value ? 'secondary' : 'outline'}
                className={cn('text-xs', step === value && 'bg-[#0E1C35] text-[#F2C94C]')}
              >
                {value}. {label}
              </Badge>
            )
          })}
        </div>

        <Separator />

        <ScrollArea className="flex-1 min-h-0 pr-2">
          {step === 1 && (
            <StepFile
              dragOver={dragOver}
              setDragOver={setDragOver}
              onFile={handleFile}
              fileName={fileName}
            />
          )}

          {step === 2 && workbook && (
            <StepSheets workbook={workbook} onNext={() => onStepChange(3)} />
          )}

          {step === 3 && workbook && (
            <StepMapping
              workbook={workbook}
              mappings={mappings}
              onMapping={setMapping}
              onNext={() => onStepChange(4)}
              onBack={() => onStepChange(2)}
            />
          )}

          {step === 4 && analyses && (
            <StepPreview
              analyses={analyses}
              onNext={() => onStepChange(5)}
              onBack={() => onStepChange(3)}
            />
          )}

          {step === 5 && (
            <StepDuplicates
              duplicates={duplicates}
              onResolve={resolveDuplicate}
              onBulk={bulkResolve}
              pendingCount={pendingDuplicates}
              onNext={() => onStepChange(6)}
              onBack={() => onStepChange(4)}
            />
          )}

          {step === 6 && (
            <StepImport
              analyses={analyses}
              importing={importing}
              progress={progress}
              onImport={onImport}
              onBack={() => onStepChange(5)}
            />
          )}

          {step === 7 && report && (
            <StepReport
              report={report}
              onExport={onExportReport}
              onClose={() => {
                onReset()
                onOpenChange(false)
              }}
            />
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}

function StepFile({
  dragOver,
  setDragOver,
  onFile,
  fileName,
}: {
  dragOver: boolean
  setDragOver: (v: boolean) => void
  onFile: (f: File) => void
  fileName: string
}) {
  return (
    <div className="space-y-4 py-2">
      <div
        className={cn(
          'border-2 border-dashed rounded-xl p-10 text-center transition-colors',
          dragOver ? 'border-[#0E1C35] bg-blue-50' : 'border-border',
        )}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          const file = e.dataTransfer.files?.[0]
          if (file) onFile(file)
        }}
      >
        <input
          id="import-xlsx"
          type="file"
          accept=".xlsx,.xls"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onFile(file)
          }}
        />
        <Label
          htmlFor="import-xlsx"
          className="cursor-pointer inline-flex flex-col items-center gap-2"
        >
          <span className="text-4xl" aria-hidden>
            📁
          </span>
          <span className="font-medium text-[#0E1C35]">
            {fileName || 'Clique para escolher o arquivo XLSX'}
          </span>
          <span className="text-sm text-muted-foreground">
            Base_Leads_A²_Inicial.xlsx · ou arraste o arquivo aqui
          </span>
        </Label>
      </div>
      <p className="text-sm text-muted-foreground">
        O arquivo é processado no seu navegador e no servidor do CRM; nenhuma linha é armazenada no
        código do projeto.
      </p>
    </div>
  )
}

function StepSheets({ workbook, onNext }: { workbook: ParsedWorkbook; onNext: () => void }) {
  return (
    <div className="space-y-4 py-2">
      <div className="grid gap-2">
        {workbook.sheetNames.map((name) => (
          <Card key={name}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">{name}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {workbook.bySheet[name]?.values.length ?? 0} linhas lidas ·{' '}
              {workbook.bySheet[name]
                ? Object.keys(workbook.bySheet[name].values[0] ?? {}).length
                : 0}{' '}
              colunas
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="flex justify-end">
        <Button onClick={onNext}>Definir mapeamento</Button>
      </div>
    </div>
  )
}

interface StepMappingProps {
  workbook: ParsedWorkbook
  mappings: Record<string, MappingSheet>
  onMapping: (sheet: string, column: string, field: string) => void
  onNext: () => void
  onBack: () => void
}

function StepMapping({ workbook, mappings, onMapping, onNext, onBack }: StepMappingProps) {
  return (
    <div className="space-y-4 py-2">
      {workbook.sheetNames.map((sheetName) => {
        const mapping = mappings[sheetName]
        if (!mapping) return null
        const labels = fieldLabelsOf(sheetName)
        return (
          <Card key={sheetName}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{sheetName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {mapping.columns.map((col) => (
                <div key={col.column} className="flex items-center gap-2">
                  <span className="flex-1 text-sm truncate" title={col.column}>
                    {col.column}
                  </span>
                  <span aria-hidden>→</span>
                  <Select
                    value={col.field || 'ignorar'}
                    onValueChange={(value) =>
                      onMapping(sheetName, col.column, value === 'ignorar' ? '' : value)
                    }
                  >
                    <SelectTrigger className="w-64" aria-label={`Destino da coluna ${col.column}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ignorar">Ignorar coluna</SelectItem>
                      {Object.entries(labels).map(([field, label]) => (
                        <SelectItem key={field} value={field}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack}>
          Voltar
        </Button>
        <Button onClick={onNext}>Validar e pré-visualizar</Button>
      </div>
    </div>
  )
}

function fieldLabelsOf(sheet: string) {
  if (sheet === 'Base de Leads') return COMPANY_FIELD_LABELS
  if (sheet.startsWith('Contatos')) return CONTACT_FIELD_LABELS
  if (sheet.startsWith('Critérios')) return CRITERION_FIELD_LABELS
  if (sheet.startsWith('Ranking')) return RANKING_FIELD_LABELS
  return {}
}

function StepPreview({
  analyses,
  onNext,
  onBack,
}: {
  analyses: NonNullable<ImportWizardProps['analyses']>
  onNext: () => void
  onBack: () => void
}) {
  const expected = 944
  const companies = analyses.companies
  const divergence =
    companies && companies.validRows !== expected ? companies.validRows - expected : 0

  return (
    <div className="space-y-4 py-2">
      {companies && (
        <Alert variant={divergence !== 0 ? 'default' : 'default'}>
          <AlertTitle>
            Empresas: {companies.validRows} válidas de {companies.readRows} linhas lidas
            {companies.emptyRows > 0 && ` (${companies.emptyRows} vazias)`}
          </AlertTitle>
          <AlertDescription>
            {divergence !== 0 ? (
              <span className={divergence > 0 ? 'text-amber-600' : 'text-destructive'}>
                Diferença de {Math.abs(divergence)} registros em relação às ~{expected} empresas
                esperadas.
                {companies.issues.length > 0 &&
                  ` ${companies.issues.length} linha(s) com problema.`}
              </span>
            ) : (
              <span className="text-emerald-600">
                Contagem em linha com o esperado (~{expected}).
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <SummaryCard title="Contatos" analysis={analyses.contacts} />
        <SummaryCard title="Critérios de Score" analysis={analyses.criteria} />
        <SummaryCard title="Ranking Semanal" analysis={analyses.ranking} />
      </div>
      {companies && companies.rows.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Prévia — empresas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="text-sm w-full">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-1 pr-4">Nome</th>
                    <th className="py-1 pr-4">CNPJ</th>
                    <th className="py-1 pr-4">Segmento</th>
                    <th className="py-1">Faturamento</th>
                  </tr>
                </thead>
                <tbody>
                  {companies.rows.slice(0, 8).map((row, index) => (
                    <tr key={index} className="border-b last:border-0">
                      <td className="py-1 pr-4">{row.name}</td>
                      <td className="py-1 pr-4">
                        {row.cnpj
                          ? row.cnpj.replace(
                              /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
                              '$1.$2.$3/$4-$5',
                            )
                          : '—'}
                      </td>
                      <td className="py-1 pr-4">{row.segment || '—'}</td>
                      <td className="py-1">
                        {row.annual_revenue > 0
                          ? row.annual_revenue.toLocaleString('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            })
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack}>
          Voltar
        </Button>
        <Button onClick={onNext}>Revisar duplicidades</Button>
      </div>
    </div>
  )
}

function SummaryCard({
  title,
  analysis,
}: {
  title: string
  analysis?: {
    validRows: number
    readRows: number
    emptyRows: number
    issues: { row: number; message: string }[]
  }
}) {
  if (!analysis) return null
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {analysis.validRows} válidas de {analysis.readRows} lidas
        {analysis.emptyRows > 0 && ` · ${analysis.emptyRows} vazias`}
        {analysis.issues.length > 0 && ` · ${analysis.issues.length} com problema`}
      </CardContent>
    </Card>
  )
}

function StepDuplicates({
  duplicates,
  onResolve,
  onBulk,
  pendingCount,
  onNext,
  onBack,
}: {
  duplicates: DuplicateCase[]
  onResolve: (index: number, resolution: DuplicateCase['resolution']) => void
  onBulk: (kind: DuplicateCase['kind'], resolution: DuplicateCase['resolution']) => void
  pendingCount: number
  onNext: () => void
  onBack: () => void
}) {
  const kindLabel: Record<DuplicateCase['kind'], string> = {
    cnpj_banco: 'CNPJ idêntico já no banco',
    cnpj_arquivo: 'CNPJ repetido no arquivo',
    nome_banco: 'Nome parecido no banco (sem CNPJ)',
    nome_arquivo: 'Nome repetido no arquivo',
  }
  return (
    <div className="space-y-4 py-2">
      {duplicates.length === 0 ? (
        <Alert>
          <AlertTitle>Nenhuma duplicidade detectada</AlertTitle>
          <AlertDescription>
            Todas as empresas do arquivo são novas em relação ao banco e entre si.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Alert variant="destructive">
            <AlertTitle>Atenção: nada é mesclado automaticamente</AlertTitle>
            <AlertDescription>
              {pendingCount > 0
                ? `${pendingCount} caso(s) aguardando decisão — revise cada um antes de importar.`
                : 'Todos os casos revisados.'}
            </AlertDescription>
          </Alert>
          {(['cnpj_banco', 'nome_banco', 'nome_arquivo'] as const).map((kind) => {
            const cases = duplicates.filter((d) => d.kind === kind)
            if (cases.length === 0) return null
            return (
              <Card key={kind}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center justify-between">
                    {kindLabel[kind]} <Badge variant="outline">{cases.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {cases.slice(0, 50).map((item) => {
                    const index = duplicates.indexOf(item)
                    return (
                      <div
                        key={index}
                        className="flex flex-wrap items-center gap-2 text-sm border rounded-lg p-2"
                      >
                        <div className="flex-1 min-w-[200px]">
                          <div className="font-medium">
                            Planilha: {item.rowName}
                            {item.rowCnpj ? ` (${item.rowCnpj})` : ''}
                          </div>
                          <div className="text-muted-foreground">
                            {item.kind === 'nome_arquivo'
                              ? `Semelhante a outra linha: ${item.existingName}`
                              : `Banco: ${item.existingName}${item.existingCnpj ? ` (${item.existingCnpj})` : ''}`}
                            {item.similarity
                              ? ` · ${Math.round(item.similarity * 100)}% parecido`
                              : ''}
                          </div>
                        </div>
                        <Select
                          value={item.resolution}
                          onValueChange={(value) =>
                            onResolve(index, value as DuplicateCase['resolution'])
                          }
                        >
                          <SelectTrigger
                            className="w-44"
                            aria-label={`Decisão para ${item.rowName}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ignorar">Ignorar novo</SelectItem>
                            <SelectItem value="substituir">Substituir existente</SelectItem>
                            <SelectItem value="ambos">Manter ambos</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )
                  })}
                  {cases.length > 50 && (
                    <p className="text-xs text-muted-foreground">
                      Exibindo 50 de {cases.length} casos deste tipo.
                    </p>
                  )}
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={() => onBulk(kind, 'ignorar')}>
                      Aplicar “ignorar” a todos
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onBulk(kind, 'substituir')}>
                      Aplicar “substituir” a todos
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onBulk(kind, 'ambos')}>
                      Aplicar “manter ambos” a todos
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </>
      )}
      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack}>
          Voltar
        </Button>
        <Button onClick={onNext}>Ir para importação</Button>
      </div>
    </div>
  )
}

function StepImport({
  analyses,
  importing,
  progress,
  onImport,
  onBack,
}: {
  analyses: ImportWizardProps['analyses']
  importing: boolean
  progress: ImportWizardProps['progress']
  onImport: () => Promise<void>
  onBack: () => void
}) {
  return (
    <div className="space-y-4 py-2">
      <div className="grid gap-2 sm:grid-cols-2 text-sm">
        <Card>
          <CardContent className="py-3">
            Empresas a importar: <strong>{analyses?.companies?.validRows ?? 0}</strong>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3">
            Contatos: <strong>{analyses?.contacts?.validRows ?? 0}</strong>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3">
            Critérios: <strong>{analyses?.criteria?.validRows ?? 0}</strong>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3">
            Ranking semanal: <strong>{analyses?.ranking?.validRows ?? 0}</strong>
          </CardContent>
        </Card>
      </div>
      {progress && (
        <div className="space-y-1">
          <Progress value={progress.total > 0 ? (progress.done / progress.total) * 100 : 0} />
          <p className="text-sm text-muted-foreground">
            {progress.step}: {progress.done}/{progress.total}
          </p>
        </div>
      )}
      {importing && (
        <p className="text-sm text-muted-foreground">Importando em lotes… não feche esta janela.</p>
      )}
      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack} disabled={importing}>
          Voltar
        </Button>
        <Button onClick={() => void onImport()} disabled={importing}>
          {importing ? 'Importando…' : 'Confirmar importação'}
        </Button>
      </div>
    </div>
  )
}

function StepReport({
  report,
  onExport,
  onClose,
}: {
  report: ImportReport
  onExport: () => void
  onClose: () => void
}) {
  const hasErrors = report.errors.length > 0
  return (
    <div className="space-y-4 py-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm">Empresas</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {report.companies.imported} importadas · {report.companies.replaced} substituídas ·{' '}
            {report.companies.ignored} ignoradas · {report.companies.failed} falhas
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm">Contatos</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {report.contacts.imported} importados · {report.contacts.linked} vinculados ·{' '}
            {report.contacts.unlinked} sem empresa · {report.contacts.failed} falhas
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm">Critérios de score</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {report.criteria.imported} novos · {report.criteria.updated} atualizados ·{' '}
            {report.criteria.failed} falhas
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm">Ranking semanal</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {report.ranking.imported} importados · {report.ranking.skipped} ignorados ·{' '}
            {report.ranking.failed} falhas
          </CardContent>
        </Card>
      </div>
      {hasErrors && (
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-destructive">
              Erros ({report.errors.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 text-sm text-destructive max-h-40 overflow-y-auto">
              {report.errors.slice(0, 40).map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <div className="flex justify-between">
        <Button variant="outline" onClick={onExport}>
          Exportar relatório
        </Button>
        <Button onClick={onClose}>Concluir</Button>
      </div>
    </div>
  )
}
