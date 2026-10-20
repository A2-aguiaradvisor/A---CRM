routerAdd(
  'POST',
  '/backend/v1/weekly-ranking/generate',
  (e) => {
    const role = e.auth.getString('role')
    if (role !== 'admin' && role !== 'gerente') {
      throw new ForbiddenError('Apenas gerentes e administradores podem gerar o ranking semanal')
    }

    const body = e.requestInfo().body || {}
    const week = String(body.week || '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) {
      throw new BadRequestError('Informe a semana no formato YYYY-MM-DD')
    }
    const parsedWeek = new Date(week + 'T00:00:00Z')
    if (isNaN(parsedWeek.getTime()) || parsedWeek.getUTCDay() !== 1) {
      throw new BadRequestError('A semana deve começar em uma segunda-feira')
    }

    let sellerIds = Array.isArray(body.seller_ids) ? body.seller_ids : []
    if (sellerIds.length === 0) sellerIds = [e.auth.id]
    const validated = []
    for (let i = 0; i < sellerIds.length; i++) {
      try {
        const seller = e.app.findRecordById('users', String(sellerIds[i]))
        if (seller.getBool('active')) validated.push(seller.id)
      } catch (_) {}
    }
    if (validated.length === 0) throw new BadRequestError('Selecione ao menos um vendedor ativo')

    const existing = e.app.findRecordsByFilter(
      'weekly_prospecting',
      "week = '" + week + "'",
      'position',
      5000,
      0,
    )
    const present = {}
    let maxPosition = 0
    for (let i = 0; i < existing.length; i++) {
      present[existing[i].getString('company')] = true
      maxPosition = Math.max(maxPosition, existing[i].getInt('position'))
    }
    const companies = e.app.findRecordsByFilter(
      'companies',
      "archived = false && priority != 'nao_avaliada' && score > 0",
      '-score,name',
      100,
      0,
    )
    const collection = e.app.findCollectionByNameOrId('weekly_prospecting')
    let created = 0
    let skipped = 0
    for (let i = 0; i < companies.length; i++) {
      const company = companies[i]
      if (present[company.id]) {
        skipped++
        continue
      }
      const record = new Record(collection)
      record.set('week', week)
      record.set('position', maxPosition + created + 1)
      record.set('company', company.id)
      record.set('score_snapshot', company.getFloat('score'))
      record.set('priority_snapshot', company.getString('priority'))
      record.set('main_trigger', company.getString('commercial_signals'))
      record.set('suggested_next_step', company.getString('next_step'))
      record.set('seller', validated[created % validated.length])
      record.set('approach_status', 'planejado')
      e.app.save(record)
      created++
    }
    return e.json(200, { created: created, skipped: skipped, total: existing.length + created })
  },
  $apis.requireAuth('users'),
)
