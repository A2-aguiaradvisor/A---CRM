import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { toast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import type { AppUser } from '@/types/crm'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import type { Company } from '@/types/crm'
import type {
  CompanyAnalysis,
  ContactAnalysis,
  CriterionAnalysis,
  RankingAnalysis,
  DuplicateCase,
  ImportReport,
} from '@/lib/import/types'
import type { ParsedWorkbook } from '@/lib/import/xlsx'
import type { MappingSheet } from '@/lib/import/mapping'
import { buildInitialMapping } from '@/lib/import/xlsx'
import { analyzeAll } from '@/lib/import/analyze'
import { importCompanies, importContacts, importCriteria, importRanking } from '@/lib/import/runner'
import { ImportWizard } from './ImportWizard'

export interface ImportManagerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** empresas já carregadas na tela (para o arquivamento de exemplos) */
  companies: Company[]
  onImported: () => void
  canArchiveSamples: boolean
}

const EMPTY_REPORT: ImportReport = {
  companies: { imported: 0, replaced: 0, ignored: 0, failed: 0 },
  contacts: { imported: 0, linked: 0, unlinked: 0, failed: 0 },
  criteria: { imported: 0, updated: 0, failed: 0 },
  ranking: { imported: 0, skipped: 0, failed: 0 },
  errors: [],
}

export function ImportManager({
  open,
  onOpenChange,
  companies,
  onImported,
  canArchiveSamples,
}: ImportManagerProps) {
  const { user: authUser } = useAuth()
  const [step, setStep] = useState(1)
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null)
  const [mappings, setMappings] = useState<Record<string, MappingSheet>>({})
  const [analyses, setAnalyses] = useState<{
    companies?: CompanyAnalysis
    contacts?: ContactAnalysis
    criteria?: CriterionAnalysis
    ranking?: RankingAnalysis
  } | null>(null)
  const [duplicates, setDuplicates] = useState<DuplicateCase[]>([])
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<{ step: string; done: number; total: number } | null>(
    null,
  )
  const [report, setReport] = useState<ImportReport | null>(null)
  const [sampleCompanies, setSampleCompanies] = useState<Company[]>([])
  const [archiving, setArchiving] = useState(false)
  const companyIdByName = useRef(new Map<string, string>())
  const sellerIdByName = useRef(new Map<string, string>())

  // Carrega empresas existentes (para duplicidades por CNPJ e para amostras) e vendedores
  const refreshExisting = useCallback(async () => {
    try {
      const [list, sellers] = await Promise.all([
        pb
          .collection('companies')
          .getFullList<Company>({ filter: 'archived != true', sort: '-created' }),
        pb.collection('users').getFullList<AppUser>({ sort: '-created' }),
      ])
      setSampleCompanies(list.filter((c) => isSample(c.name)))
      const map = new Map<string, string>()
      for (const user of sellers) {
        if (user.name) map.set(user.name.toLowerCase(), user.id)
        if (user.email) map.set(user.email.toLowerCase(), user.id)
      }
      sellerIdByName.current = map
    } catch {
      setSampleCompanies([])
    }
  }, [])

  useEffect(() => {
    if (open) void refreshExisting()
  }, [open, refreshExisting])

  const existingCompanies = companies.map((c) => ({ id: c.id, name: c.name, cnpj: c.cnpj }))

  const handleAnalyze = useCallback(
    async (m: Record<string, MappingSheet>) => {
      if (!workbook) return
      try {
        const result = await analyzeAll(workbook, m, existingCompanies)
        setAnalyses(result)
        setDuplicates(result.companies?.duplicates ?? [])
        setStep(4)
      } catch (err) {
        toast({
          title: 'Erro ao analisar planilha',
          description: getErrorMessage(err),
          variant: 'destructive',
        })
      }
    },
    [workbook, companies],
  )

  const handleImport = useCallback(
    async (overwriteConfirmed = false) => {
      if (!analyses) return
      setImporting(true)
      const finalReport: ImportReport = { ...EMPTY_REPORT, errors: [] }
      try {
        // 1. empresas (gera mapa id por nome para vincular contatos/ranking)
        if (analyses.companies && analyses.companies.validRows > 0) {
          setProgress({ step: 'Empresas', done: 0, total: analyses.companies.validRows })
          const companyResult = await importCompanies(
            analyses.companies,
            duplicates,
            existingCompanies,
            (p) => setProgress({ step: 'Empresas', ...p }),
          )
          finalReport.companies = {
            imported: companyResult.imported,
            replaced: companyResult.replaced,
            ignored: companyResult.ignored,
            failed: companyResult.failed,
          }
          finalReport.errors.push(...companyResult.errors)
          for (const [name, id] of Object.entries(companyResult.idMap)) {
            companyIdByName.current.set(name, id)
          }
        }

        // empresas existentes também entram no mapa (para contatos e ranking)
        for (const c of companies) {
          if (!companyIdByName.current.has(c.name)) companyIdByName.current.set(c.name, c.id)
        }
        for (const c of sampleCompanies) {
          if (!companyIdByName.current.has(c.name)) companyIdByName.current.set(c.name, c.id)
        }

        // 2. contatos
        if (analyses.contacts && analyses.contacts.validRows > 0) {
          setProgress({ step: 'Contatos', done: 0, total: analyses.contacts.validRows })
          const contactResult = await importContacts(
            analyses.contacts,
            companyIdByName.current,
            (p) => setProgress({ step: 'Contatos', ...p }),
          )
          finalReport.contacts = { ...contactResult }
          finalReport.errors.push(...contactResult.errors)
        }

        // 3. critérios
        if (analyses.criteria && analyses.criteria.validRows > 0) {
          setProgress({ step: 'Critérios', done: 0, total: analyses.criteria.validRows })
          const criterionResult = await importCriteria(analyses.criteria, overwriteConfirmed, (p) =>
            setProgress({ step: 'Critérios', ...p }),
          )
          finalReport.criteria = { ...criterionResult }
          finalReport.errors.push(...criterionResult.errors)
        }

        // 4. ranking
        if (analyses.ranking && analyses.ranking.validRows > 0) {
          setProgress({ step: 'Ranking', done: 0, total: analyses.ranking.validRows })
          const rankingResult = await importRanking(
            analyses.ranking,
            companyIdByName.current,
            sellerIdByName.current,
            authUser?.id ?? '',
            (p) => setProgress({ step: 'Ranking semanal', ...p }),
          )
          finalReport.ranking = { ...rankingResult }
          finalReport.errors.push(...rankingResult.errors)
        }

        setReport(finalReport)
        setStep(7)
        onImported()
        toast({ title: 'Importação concluída', description: 'Registros gravados no banco.' })
      } catch (err) {
        finalReport.errors.push(getErrorMessage(err))
        setReport(finalReport)
        setStep(7)
        onImported()
      } finally {
        setImporting(false)
        setProgress(null)
      }
    },
    [analyses, duplicates, companies, sampleCompanies, authUser?.id, onImported],
  )

  const handleExportReport = useCallback(() => {
    if (!report) return
    const lines = [
      'Relatório de importação — ' + new Date().toLocaleString('pt-BR'),
      '',
      `Empresas: ${report.companies.imported} importadas, ${report.companies.replaced} substituídas, ${report.companies.ignored} ignoradas, ${report.companies.failed} falhas`,
      `Contatos: ${report.contacts.imported} importados, ${report.contacts.linked} vinculados, ${report.contacts.unlinked} sem empresa, ${report.contacts.failed} falhas`,
      `Critérios: ${report.criteria.imported} novos, ${report.criteria.updated} atualizados, ${report.criteria.failed} falhas`,
      `Ranking: ${report.ranking.imported} importados, ${report.ranking.skipped} ignorados, ${report.ranking.failed} falhas`,
      '',
      'Erros:',
      ...(report.errors.length ? report.errors : ['(nenhum)']),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `relatorio-importacao-${new Date().toISOString().slice(0, 10)}.txt`
    link.click()
    URL.revokeObjectURL(url)
  }, [report])

  const handleArchiveSamples = useCallback(async () => {
    setArchiving(true)
    try {
      const ids = sampleCompanies.map((c) => c.id)
      await pb.send('/backend/v1/import/archive-samples', { method: 'POST', body: { ids } })
      toast({
        title: 'Empresas de exemplo arquivadas',
        description: `${ids.length} registros marcados como arquivados.`,
      })
      await refreshExisting()
      onImported()
    } catch (err) {
      toast({
        title: 'Erro ao arquivar',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setArchiving(false)
    }
  }, [sampleCompanies, refreshExisting, onImported])

  const handleReset = useCallback(() => {
    setStep(1)
    setWorkbook(null)
    setMappings({})
    setAnalyses(null)
    setDuplicates([])
    setReport(null)
    setProgress(null)
  }, [])

  return (
    <>
      <ImportWizard
        open={open}
        onOpenChange={onOpenChange}
        step={step}
        onStepChange={setStep}
        workbook={workbook}
        onWorkbookChange={setWorkbook}
        mappings={mappings}
        onMappingsChange={setMappings}
        analyses={analyses}
        onAnalysesChange={setAnalyses}
        duplicates={duplicates}
        onDuplicatesChange={setDuplicates}
        onImport={handleImport}
        importing={importing}
        progress={progress}
        report={report}
        onExportReport={handleExportReport}
        onReset={handleReset}
      />
      {canArchiveSamples && (
        <Card className="mt-4 border-amber-200 bg-amber-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-amber-800">Dados de demonstração</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-amber-800 space-y-2">
            <p>
              Existem {sampleCompanies.length} empresas de exemplo (Ambev, Vale, Itaú, Localiza,
              Suzano, Grupo SBF) criadas na instalação. Ao importar a base real, você pode
              arquivá-las (exclusão lógica — nada é apagado).
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={handleArchiveSamples}
              disabled={archiving || sampleCompanies.length === 0}
            >
              {archiving ? 'Arquivando…' : 'Arquivar empresas de exemplo'}
            </Button>
          </CardContent>
        </Card>
      )}
    </>
  )
}

function isSample(name: string): boolean {
  const n = name.toLowerCase()
  return ['ambev', 'vale', 'itaú', 'itau', 'localiza', 'suzano', 'grupo sbf'].some((s) =>
    n.includes(s),
  )
}
