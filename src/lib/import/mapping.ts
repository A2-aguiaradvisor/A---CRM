export interface MappingColumn {
  /** nome da coluna no XLSX */
  column: string
  /** campo de destino no banco ('' = ignorar) */
  field: string
}

export interface MappingSheet {
  /** aba alvo, ex.: 'Base de Leads' */
  sheet: string
  columns: MappingColumn[]
}

export const COMPANY_FIELD_LABELS: Record<string, string> = {
  name: 'Nome da empresa *',
  cnpj: 'CNPJ',
  segment: 'Segmento',
  annual_revenue: 'Faturamento anual',
  main_contact_name: 'Contato principal',
  main_contact_role: 'Cargo do contato',
  phone: 'Telefone',
  email: 'E-mail',
  address: 'Endereço',
  erp: 'ERP',
  regulator: 'Regulador',
  bdo_structure: 'Estrutura BDO',
  partners: 'Sócios',
  linkedin: 'LinkedIn',
  commercial_signals: 'Sinais comerciais',
  proposal_history: 'Histórico de propostas',
  notes: 'Observações',
  fit_service: 'Score: fit com serviço (1-5)',
  pain_signal: 'Score: sinal de dor (1-5)',
  decision_access: 'Score: acesso ao decisor (1-5)',
  recent_activity: 'Score: atividade recente (1-5)',
}

export const CONTACT_FIELD_LABELS: Record<string, string> = {
  companyName: 'Empresa (nome para vincular) *',
  name: 'Nome do contato *',
  role: 'Cargo',
  email: 'E-mail',
  phone: 'Telefone',
  linkedin: 'LinkedIn',
  notes: 'Observações',
}

export const CRITERION_FIELD_LABELS: Record<string, string> = {
  code: 'Código *',
  label: 'Rótulo *',
  description: 'Descrição',
  order: 'Ordem',
  active: 'Ativo',
}

export const RANKING_FIELD_LABELS: Record<string, string> = {
  week: 'Semana (AAAA-MM-DD) *',
  position: 'Posição',
  companyName: 'Empresa (nome para vincular) *',
  main_trigger: 'Principal gatilho',
  suggested_next_step: 'Próximo passo sugerido',
  sellerName: 'Vendedor (nome ou e-mail)',
  planned_contact_date: 'Data prevista de contato',
  approach_status: 'Status da abordagem',
}

const norm = (v: string) =>
  String(v)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')

/** Sugere o campo de destino a partir do nome da coluna do XLSX. */
export function suggestField(sheet: string, column: string): string {
  const key = norm(column)
  const isCompany = sheet === 'Base de Leads'
  const isContact = sheet.startsWith('Contatos')
  const isCriterion = sheet.startsWith('Critérios')
  const isRanking = sheet.startsWith('Ranking')

  const table: [RegExp, string][] = isCompany
    ? [
        [/^nomedaempresa$|^empresa$|^nome$|^razaosocial$|^razaosocial(cnpj)$/, 'name'],
        [/cnpj/, 'cnpj'],
        [/segmento|^setor$|^ramo$/, 'segment'],
        [/faturamento|^receita|receitaanual/, 'annual_revenue'],
        [/propostarealizadas|propostasrealizadas|historicopropostas|propostas/, 'proposal_history'],
        [/contatoprincipal|^contato$|^responsavel$/, 'main_contact_name'],
        [/cargocontato|^cargo$/, 'main_contact_role'],
        [/^telefone$|^tel$|^whatsapp$|^celular$/, 'phone'],
        [/^email$|^e-mail$|^correio$/, 'email'],
        [/endereco|^cidade$|^uf$|^estado$/, 'address'],
        [/^erp$|^sistemaerp$/, 'erp'],
        [/regulador|^orgaoregulador$/, 'regulator'],
        [/estruturabdo|^estrutura$|^bdopillars$/, 'bdo_structure'],
        [/socios|^socio$|^quotaholders$/, 'partners'],
        [/linkedin/, 'linkedin'],
        [/sinaiscomerciais|^gatilhos?$|oportunidadesidentificadas/, 'commercial_signals'],
        [/observacoes|^notas$|^comentarios$/, 'notes'],
        [/fitcomservico|^fit$|^fitservico$/, 'fit_service'],
        [/sinaldedor|^dor$|^painsinal$/, 'pain_signal'],
        [/acessoaodecisor|acessoaodecisores|^decisor$/, 'decision_access'],
        [/atividaderecente|^atividade$|^recencia$/, 'recent_activity'],
      ]
    : isContact
      ? [
          [/empresa|^company$|^clientedeorigem$/, 'companyName'],
          [/^nome$|^nomecontato$|^contato$/, 'name'],
          [/cargo|^funcao$|^posicao$/, 'role'],
          [/^email$|^e-mail$/, 'email'],
          [/^telefone$|^tel$|^celular$|^whatsapp$/, 'phone'],
          [/linkedin/, 'linkedin'],
          [/observacoes|^notas$/, 'notes'],
        ]
      : isCriterion
        ? [
            [/^codigo$|^code$|^criterio$/, 'code'],
            [/^rotulo$|^label$|^nome$|^criterio$/, 'label'],
            [/^descricao$|^description$/, 'description'],
            [/^ordem$|^order$|^prioridade$|^peso$/, 'order'],
            [/^ativo$|^active$|^status$/, 'active'],
          ]
        : isRanking
          ? [
              [/^semana$|^week$|^data$|^referencia$/, 'week'],
              [/^posicao$|^position$|^rank$|^ranking$/, 'position'],
              [/^empresa$|^nomeempresa$|^company$/, 'companyName'],
              [/gatilho|^trigger$|^sinal$/, 'main_trigger'],
              [/proximopasso|^nextstep$|^acao$/, 'suggested_next_step'],
              [/vendedor|^seller$|^responsavel$/, 'sellerName'],
              [/dataprevista|^datalancamento$|^previsaodecontato$/, 'planned_contact_date'],
              [/statusabordagem|^abordagem$|^status$/, 'approach_status'],
            ]
          : []

  for (const [pattern, field] of table) {
    if (pattern.test(key)) return field
  }
  return ''
}
