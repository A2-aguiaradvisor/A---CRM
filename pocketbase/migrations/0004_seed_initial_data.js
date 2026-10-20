migrate(
  (app) => {
    const admin = app.findAuthRecordByEmail('users', 'vinicius_contabeis89@yahoo.com.br')
    const criteriaCollection = app.findCollectionByNameOrId('score_criteria')
    const settingsCollection = app.findCollectionByNameOrId('score_settings')
    const companiesCollection = app.findCollectionByNameOrId('companies')
    const weeklyCollection = app.findCollectionByNameOrId('weekly_prospecting')

    const criteria = [
      ['fit_service', 'Fit com serviço', 'Aderência à controladoria estratégica e FP&A', 1],
      ['pain_signal', 'Sinal de dor', 'Necessidade potencial identificada', 2],
      ['decision_access', 'Acesso ao decisor', 'Facilidade de relacionamento com o decisor', 3],
      ['recent_activity', 'Atividade recente', 'Gatilhos comerciais observados', 4],
    ]

    for (let i = 0; i < criteria.length; i++) {
      const item = criteria[i]
      const existing = app.findRecordsByFilter(
        'score_criteria',
        "code = '" + item[0] + "'",
        '',
        1,
        0,
      )
      if (existing.length === 0) {
        const record = new Record(criteriaCollection)
        record.set('code', item[0])
        record.set('label', item[1])
        record.set('description', item[2])
        record.set('order', item[3])
        record.set('active', true)
        app.save(record)
      }
    }

    if (app.countRecords('score_settings') === 0) {
      const settings = new Record(settingsCollection)
      settings.set('high_threshold', 75)
      settings.set('medium_threshold', 50)
      settings.set('low_threshold', 20)
      app.save(settings)
    }

    const samples = [
      {
        name: 'Ambev',
        cnpj: '00000000000101',
        segment: 'Alimentos e Bebidas',
        score: 85,
        rating: 4.25,
        contact: 'Carla Mendes',
        role: 'Diretora Financeira',
        phone: '(11) 5000-1234',
        email: 'carla.mendes@exemplo.com.br',
        status: 'em_prospeccao',
        next: 'Apresentar diagnóstico financeiro',
        revenue: 82000000000,
      },
      {
        name: 'Vale',
        cnpj: '00000000000202',
        segment: 'Mineração',
        score: 92,
        rating: 4.6,
        contact: 'Ricardo Lima',
        role: 'Diretor de Planejamento',
        phone: '(21) 5000-2234',
        email: 'ricardo.lima@exemplo.com.br',
        status: 'proposta_enviada',
        next: 'Realizar follow-up da proposta',
        revenue: 210000000000,
      },
      {
        name: 'Grupo SBF',
        cnpj: '00000000000303',
        segment: 'Varejo',
        score: 70,
        rating: 3.5,
        contact: 'Mariana Costa',
        role: 'Gerente Financeira',
        phone: '(11) 5000-3234',
        email: 'mariana.costa@exemplo.com.br',
        status: 'em_qualificacao',
        next: 'Mapear desafios de FP&A',
        revenue: 7200000000,
      },
      {
        name: 'Localiza',
        cnpj: '00000000000404',
        segment: 'Transporte',
        score: 88,
        rating: 4.4,
        contact: 'Eduardo Almeida',
        role: 'CFO',
        phone: '(31) 5000-4234',
        email: 'eduardo.almeida@exemplo.com.br',
        status: 'reuniao_agendada',
        next: 'Conduzir reunião de descoberta',
        revenue: 32000000000,
      },
      {
        name: 'Suzano',
        cnpj: '00000000000505',
        segment: 'Papel e Celulose',
        score: 80,
        rating: 4,
        contact: 'Fernanda Oliveira',
        role: 'Gerente de FP&A',
        phone: '(11) 5000-5234',
        email: 'fernanda.oliveira@exemplo.com.br',
        status: 'em_prospeccao',
        next: 'Enviar material sobre controladoria',
        revenue: 48000000000,
      },
      {
        name: 'Itaú',
        cnpj: '00000000000606',
        segment: 'Financeiro',
        score: 90,
        rating: 4.5,
        contact: 'Roberto Silva',
        role: 'Diretor Executivo',
        phone: '(11) 5000-6234',
        email: 'roberto.silva@exemplo.com.br',
        status: 'em_negociacao',
        next: 'Alinhar escopo executivo',
        revenue: 155000000000,
      },
    ]

    const seededCompanies = []
    for (let i = 0; i < samples.length; i++) {
      const item = samples[i]
      const existing = app.findRecordsByFilter('companies', "cnpj = '" + item.cnpj + "'", '', 1, 0)
      let company
      if (existing.length > 0) {
        company = existing[0]
      } else {
        company = new Record(companiesCollection)
        company.set('name', item.name)
        company.set('cnpj', item.cnpj)
        company.set('segment', item.segment)
        company.set('annual_revenue', item.revenue)
        company.set('main_contact_name', item.contact)
        company.set('main_contact_role', item.role)
        company.set('phone', item.phone)
        company.set('email', item.email)
        company.set('fit_service', item.rating)
        company.set('pain_signal', item.rating)
        company.set('decision_access', item.rating)
        company.set('recent_activity', item.rating)
        company.set('score', item.score)
        company.set('priority', item.score >= 75 ? 'alta' : item.score >= 50 ? 'media' : 'baixa')
        company.set('commercial_status', item.status)
        company.set('next_step', item.next)
        company.set('owner', admin.id)
        company.set('notes', 'Empresa de exemplo para validação da primeira execução do CRM.')
        company.set(
          'commercial_signals',
          'Potencial aderência a controladoria estratégica e inteligência de dados.',
        )
        company.set('possible_duplicate', false)
        company.set('archived', false)
        app.save(company)
      }
      seededCompanies.push(company)
    }

    const today = new Date()
    const day = today.getUTCDay()
    const offset = day === 0 ? -6 : 1 - day
    const monday = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset),
    )
    const week = monday.toISOString().slice(0, 10)

    for (let i = 0; i < 3; i++) {
      const company = seededCompanies[i]
      const existing = app.findRecordsByFilter(
        'weekly_prospecting',
        "week = '" + week + "' && company = '" + company.id + "'",
        '',
        1,
        0,
      )
      if (existing.length === 0) {
        const record = new Record(weeklyCollection)
        record.set('week', week)
        record.set('position', i + 1)
        record.set('company', company.id)
        record.set('score_snapshot', company.getFloat('score'))
        record.set('priority_snapshot', company.getString('priority'))
        record.set('main_trigger', company.getString('commercial_signals'))
        record.set('suggested_next_step', company.getString('next_step'))
        record.set('seller', admin.id)
        const planned = new Date(monday.getTime() + (i + 1) * 86400000)
        record.set('planned_contact_date', planned.toISOString())
        record.set('approach_status', 'planejado')
        app.save(record)
      }
    }
  },
  (app) => {
    const companies = app.findRecordsByFilter('companies', "cnpj ~ '00000000000'", '', 100, 0)
    for (let i = 0; i < companies.length; i++) {
      app.delete(companies[i])
    }

    const criteriaCodes = ['fit_service', 'pain_signal', 'decision_access', 'recent_activity']
    for (let i = 0; i < criteriaCodes.length; i++) {
      const records = app.findRecordsByFilter(
        'score_criteria',
        "code = '" + criteriaCodes[i] + "'",
        '',
        1,
        0,
      )
      if (records.length > 0) app.delete(records[0])
    }
  },
)
