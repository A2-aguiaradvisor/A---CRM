migrate(
  (app) => {
    const companiesId = app.findCollectionByNameOrId('companies').id
    const relatedAccess =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || company.owner = @request.auth.id)"
    const opportunityAccess =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || owner = @request.auth.id)"

    const contacts = new Collection({
      name: 'contacts',
      type: 'base',
      listRule: relatedAccess,
      viewRule: relatedAccess,
      createRule: "@request.auth.id != ''",
      updateRule: relatedAccess,
      deleteRule:
        "@request.auth.role = 'admin' || @request.auth.role = 'gerente' || company.owner = @request.auth.id",
      fields: [
        {
          name: 'company',
          type: 'relation',
          required: true,
          collectionId: companiesId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'name', type: 'text', required: true, max: 200 },
        { name: 'role', type: 'text', max: 160 },
        { name: 'email', type: 'email' },
        { name: 'phone', type: 'text', max: 40 },
        { name: 'linkedin', type: 'url' },
        { name: 'is_primary', type: 'bool' },
        { name: 'notes', type: 'text', max: 5000 },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['ativo', 'historico', 'sem_cargo_atual'],
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_contacts_company ON contacts (company)',
        'CREATE INDEX idx_contacts_name ON contacts (name)',
      ],
    })
    app.save(contacts)

    const opportunities = new Collection({
      name: 'opportunities',
      type: 'base',
      listRule: opportunityAccess,
      viewRule: opportunityAccess,
      createRule: "@request.auth.id != ''",
      updateRule: opportunityAccess,
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: 'company',
          type: 'relation',
          required: true,
          collectionId: companiesId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'title', type: 'text', required: true, max: 240 },
        { name: 'service_interest', type: 'text', max: 1000 },
        { name: 'estimated_value', type: 'number', min: 0 },
        {
          name: 'revenue_type',
          type: 'select',
          values: [
            'projeto_pontual',
            'retainer_mensal',
            'controladoria_terceirizada',
            'projeto_hibrido',
          ],
          maxSelect: 1,
        },
        {
          name: 'stage',
          type: 'select',
          required: true,
          values: [
            'prospeccao',
            'qualificacao',
            'diagnostico',
            'definicao_solucao',
            'proposta_enviada',
            'negociacao',
            'ganho',
            'perdido',
          ],
          maxSelect: 1,
        },
        {
          name: 'owner',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'probability', type: 'number', min: 0, max: 100 },
        { name: 'close_date', type: 'date' },
        { name: 'next_step', type: 'text', max: 500 },
        { name: 'next_followup_date', type: 'date' },
        {
          name: 'flags',
          type: 'select',
          values: ['urgente', 'decisor_mapeado', 'orcamento_aprovado', 'risco'],
          maxSelect: 4,
        },
        { name: 'notes', type: 'text', max: 10000 },
        { name: 'stage_changed_at', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_opportunities_company ON opportunities (company)',
        'CREATE INDEX idx_opportunities_owner ON opportunities (owner)',
        'CREATE INDEX idx_opportunities_stage ON opportunities (stage)',
        'CREATE INDEX idx_opportunities_close_date ON opportunities (close_date)',
      ],
    })
    app.save(opportunities)

    const weekly = new Collection({
      name: 'weekly_prospecting',
      type: 'base',
      listRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || seller = @request.auth.id)",
      viewRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || seller = @request.auth.id)",
      createRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || seller = @request.auth.id)",
      updateRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || seller = @request.auth.id)",
      deleteRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || seller = @request.auth.id)",
      fields: [
        {
          name: 'week',
          type: 'text',
          required: true,
          min: 10,
          max: 10,
          pattern: '^\\d{4}-\\d{2}-\\d{2}$',
        },
        { name: 'position', type: 'number', min: 0, onlyInt: true },
        {
          name: 'company',
          type: 'relation',
          required: true,
          collectionId: companiesId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'score_snapshot', type: 'number', min: 0, max: 100 },
        {
          name: 'priority_snapshot',
          type: 'select',
          values: ['alta', 'media', 'baixa', 'nao_avaliada'],
          maxSelect: 1,
        },
        { name: 'main_trigger', type: 'text', max: 1000 },
        { name: 'suggested_next_step', type: 'text', max: 1000 },
        {
          name: 'seller',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'planned_contact_date', type: 'date' },
        {
          name: 'approach_status',
          type: 'select',
          required: true,
          values: ['planejado', 'contatado', 'reagendado', 'nao_respondeu', 'convertido'],
          maxSelect: 1,
        },
        { name: 'last_interaction_date', type: 'date' },
        { name: 'contact_result', type: 'text', max: 3000 },
        { name: 'next_action', type: 'text', max: 1000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_weekly_prospecting_week_company ON weekly_prospecting (week, company)',
        'CREATE INDEX idx_weekly_prospecting_week ON weekly_prospecting (week)',
        'CREATE INDEX idx_weekly_prospecting_seller ON weekly_prospecting (seller)',
        'CREATE INDEX idx_weekly_prospecting_status ON weekly_prospecting (approach_status)',
      ],
    })
    app.save(weekly)

    const goals = new Collection({
      name: 'weekly_goals',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin' || @request.auth.role = 'gerente'",
      updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'gerente'",
      deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'gerente'",
      fields: [
        {
          name: 'week',
          type: 'text',
          required: true,
          min: 10,
          max: 10,
          pattern: '^\\d{4}-\\d{2}-\\d{2}$',
        },
        {
          name: 'seller',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'target_contacts', type: 'number', min: 0, onlyInt: true },
        { name: 'target_meetings', type: 'number', min: 0, onlyInt: true },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_weekly_goals_week_seller ON weekly_goals (week, seller)',
        'CREATE INDEX idx_weekly_goals_week ON weekly_goals (week)',
        'CREATE INDEX idx_weekly_goals_seller ON weekly_goals (seller)',
      ],
    })
    app.save(goals)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('weekly_goals'))
    app.delete(app.findCollectionByNameOrId('weekly_prospecting'))
    app.delete(app.findCollectionByNameOrId('opportunities'))
    app.delete(app.findCollectionByNameOrId('contacts'))
  },
)
