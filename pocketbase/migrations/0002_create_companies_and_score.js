migrate(
  (app) => {
    const companyAccess =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || owner = @request.auth.id)"
    const companyWrite =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'gerente' || owner = @request.auth.id)"

    const companies = new Collection({
      id: 'a2companies0001',
      name: 'companies',
      type: 'base',
      listRule: companyAccess,
      viewRule: companyAccess,
      createRule: "@request.auth.id != ''",
      updateRule: companyWrite,
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'name', type: 'text', required: true, max: 240 },
        { name: 'cnpj', type: 'text', max: 14 },
        { name: 'segment', type: 'text', max: 160 },
        { name: 'annual_revenue', type: 'number', min: 0 },
        { name: 'main_contact_name', type: 'text', max: 200 },
        { name: 'main_contact_role', type: 'text', max: 160 },
        { name: 'phone', type: 'text', max: 40 },
        { name: 'email', type: 'email' },
        { name: 'address', type: 'text', max: 500 },
        { name: 'fit_service', type: 'number', min: 1, max: 5 },
        { name: 'pain_signal', type: 'number', min: 1, max: 5 },
        { name: 'decision_access', type: 'number', min: 1, max: 5 },
        { name: 'recent_activity', type: 'number', min: 1, max: 5 },
        { name: 'score', type: 'number', min: 0, max: 100 },
        {
          name: 'priority',
          type: 'select',
          required: true,
          values: ['alta', 'media', 'baixa', 'nao_avaliada'],
          maxSelect: 1,
        },
        {
          name: 'commercial_status',
          type: 'select',
          required: true,
          values: [
            'nao_contatado',
            'em_prospeccao',
            'em_qualificacao',
            'reuniao_agendada',
            'proposta_enviada',
            'em_negociacao',
            'cliente',
            'arquivado',
            'sem_interesse',
          ],
          maxSelect: 1,
        },
        { name: 'next_step', type: 'text', max: 500 },
        { name: 'next_followup_date', type: 'date' },
        {
          name: 'owner',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'notes', type: 'text', max: 10000 },
        { name: 'erp', type: 'text', max: 240 },
        { name: 'regulator', type: 'text', max: 240 },
        { name: 'bdo_structure', type: 'text', max: 2000 },
        { name: 'partners', type: 'text', max: 2000 },
        { name: 'linkedin', type: 'url' },
        { name: 'commercial_signals', type: 'text', max: 5000 },
        { name: 'proposal_history', type: 'text', max: 10000 },
        { name: 'possible_duplicate', type: 'bool' },
        { name: 'archived', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_companies_cnpj ON companies (cnpj)',
        'CREATE INDEX idx_companies_name ON companies (name)',
        'CREATE INDEX idx_companies_owner ON companies (owner)',
        'CREATE INDEX idx_companies_priority ON companies (priority)',
        'CREATE INDEX idx_companies_commercial_status ON companies (commercial_status)',
        'CREATE INDEX idx_companies_segment ON companies (segment)',
        'CREATE INDEX idx_companies_score ON companies (score)',
        'CREATE INDEX idx_companies_next_followup_date ON companies (next_followup_date)',
      ],
    })
    app.save(companies)

    companies.fields.add(
      new RelationField({
        name: 'duplicate_of',
        collectionId: companies.id,
        cascadeDelete: false,
        maxSelect: 1,
      }),
    )
    app.save(companies)

    const criteria = new Collection({
      name: 'score_criteria',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'code', type: 'text', required: true, max: 80 },
        { name: 'label', type: 'text', required: true, max: 160 },
        { name: 'description', type: 'text', max: 1000 },
        { name: 'order', type: 'number', min: 0, onlyInt: true },
        { name: 'active', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_score_criteria_code ON score_criteria (code)',
        'CREATE INDEX idx_score_criteria_order ON score_criteria (`order`)',
      ],
    })
    app.save(criteria)

    const settings = new Collection({
      name: 'score_settings',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'high_threshold', type: 'number', min: 0, max: 100 },
        { name: 'medium_threshold', type: 'number', min: 0, max: 100 },
        { name: 'low_threshold', type: 'number', min: 0, max: 100 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(settings)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('score_settings'))
    app.delete(app.findCollectionByNameOrId('score_criteria'))
    app.delete(app.findCollectionByNameOrId('companies'))
  },
)
