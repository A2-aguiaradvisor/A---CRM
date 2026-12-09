/**
 * Rotas de importação em lote — Server-Side (pb_hooks).
 * O cliente resolve duplicidades e manda o que o usuário decidiu; o backend
 * revalida papel (admin/gerente), CNPJ e não sobrescreve nada sem confirmação.
 *
 * POST /backend/v1/import/companies
 * POST /backend/v1/import/contacts
 * POST /backend/v1/import/criteria
 * POST /backend/v1/import/ranking
 * POST /backend/v1/import/archive-samples
 *
 * IMPORTANTE (JSVM): todo o código vive DENTRO de cada callback — declarações
 * de nível superior não são visíveis dentro dos callbacks em runtime.
 */

routerAdd(
  'POST',
  '/backend/v1/import/companies',
  (e) => {
    // --- verificação de papel (gerente/admin) ---
    const role = e.auth.getString('role')
    if (role !== 'admin' && role !== 'gerente') {
      throw new ForbiddenError('Apenas gerentes e administradores podem importar a base comercial')
    }

    // --- helpers (definidos dentro do callback, sem referências externas) ---
    const digits = (value) => String(value || '').replace(/\D/g, '')

    const isValidCnpj = (value) => {
      if (value.length !== 14) return false
      if (/^(\d)\1{13}$/.test(value)) return false
      const calc = (base) => {
        let weight = base.length - 7
        let sum = 0
        for (let i = 0; i < base.length; i++) {
          sum += Number(base[i]) * weight--
          if (weight < 2) weight = 9
        }
        const rest = sum % 11
        return rest < 2 ? 0 : 11 - rest
      }
      const d1 = calc(value.slice(0, 12))
      const d2 = calc(value.slice(0, 12) + d1)
      return value.slice(12) === '' + d1 + d2
    }

    // faturamento só entra quando NÃO vem de linha de proposta histórica
    const isProposalLike = (source) => source === 'proposal'

    const buildCompanyPayload = (body) => {
      const payload = {}
      const textFields = [
        'name',
        'segment',
        'main_contact_name',
        'main_contact_role',
        'phone',
        'email',
        'address',
        'erp',
        'regulator',
        'bdo_structure',
        'partners',
        'linkedin',
        'commercial_signals',
        'proposal_history',
        'notes',
      ]
      for (let i = 0; i < textFields.length; i++) {
        const field = textFields[i]
        if (body[field] !== undefined && body[field] !== null && String(body[field]) !== '') {
          payload[field] = String(body[field])
        }
      }
      const cnpj = digits(body.cnpj)
      if (cnpj) {
        if (!isValidCnpj(cnpj)) {
          throw new BadRequestError('CNPJ inválido: ' + cnpj, {
            cnpj: new ValidationError('invalid_cnpj', 'CNPJ inválido'),
          })
        }
        payload.cnpj = cnpj
      }
      if (body.annual_revenue !== undefined && !isProposalLike(body.proposal_source)) {
        const revenue = Number(body.annual_revenue)
        if (isFinite(revenue) && revenue > 0) payload.annual_revenue = revenue
      }
      const scoreFields = ['fit_service', 'pain_signal', 'decision_access', 'recent_activity']
      for (let j = 0; j < scoreFields.length; j++) {
        const value = Number(body[scoreFields[j]])
        if (isFinite(value) && value >= 1 && value <= 5) payload[scoreFields[j]] = value
      }
      return payload
    }

    const body = e.requestInfo().body || {}
    const rows = Array.isArray(body.rows) ? body.rows : []

    let imported = 0
    let replaced = 0
    let ignored = 0
    let failed = 0
    const errors = []
    const idMap = {} // rowKey -> record id

    const collection = e.app.findCollectionByNameOrId('companies')

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowKey = String(row._key || '')
      const action = String(row._action || 'create')
      try {
        const cnpj = digits(row.cnpj)

        if (action === 'skip') {
          ignored++
          continue
        }

        if (action === 'replace') {
          const target = e.app.findRecordById('companies', String(row._existing_id || ''))
          const payload = buildCompanyPayload(row)
          for (const field in payload) target.set(field, payload[field])
          target.set('possible_duplicate', false)
          target.set('duplicate_of', '')
          e.app.save(target)
          idMap[rowKey] = target.id
          replaced++
          continue
        }

        // create: valida conflito real de CNPJ no banco (defesa extra no servidor)
        if (cnpj) {
          const matches = e.app.findRecordsByFilter('companies', "cnpj = '" + cnpj + "'", '', 1, 0)
          if (matches.length > 0) {
            failed++
            errors.push(
              'linha ' +
                String(row._row || i + 1) +
                ': CNPJ já cadastrado (' +
                matches[0].getString('name') +
                ')',
            )
            continue
          }
        }
        const record = new Record(collection)
        const createPayload = buildCompanyPayload(row)
        for (const f in createPayload) record.set(f, createPayload[f])
        if (!record.getString('commercial_status')) record.set('commercial_status', 'nao_contatado')
        if (!record.getString('priority')) record.set('priority', 'nao_avaliada')
        record.set('possible_duplicate', false)
        record.set('duplicate_of', '')
        record.set('archived', false)
        e.app.save(record)
        idMap[rowKey] = record.id
        imported++
      } catch (err) {
        failed++
        errors.push('linha ' + String(row._row || i + 1) + ': ' + (err.message || err))
      }
    }

    return e.json(200, {
      imported: imported,
      replaced: replaced,
      ignored: ignored,
      failed: failed,
      errors: errors,
      idMap: idMap,
    })
  },
  $apis.requireAuth('users'),
)

routerAdd(
  'POST',
  '/backend/v1/import/contacts',
  (e) => {
    const role = e.auth.getString('role')
    if (role !== 'admin' && role !== 'gerente') {
      throw new ForbiddenError('Apenas gerentes e administradores podem importar a base comercial')
    }

    const body = e.requestInfo().body || {}
    const rows = Array.isArray(body.rows) ? body.rows : []
    const companyMap = body.company_map || {} // contact rowKey -> company id

    let imported = 0
    let linked = 0
    let unlinked = 0
    let failed = 0
    const errors = []
    const collection = e.app.findCollectionByNameOrId('contacts')

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        const name = String(row.name || '').trim()
        if (!name) {
          failed++
          errors.push('linha ' + String(row._row || i + 1) + ': contato sem nome')
          continue
        }
        const record = new Record(collection)
        record.set('name', name)
        record.set('status', 'historico') // histórico: nunca tratado como decisor atual
        record.set('is_primary', false)
        if (row.role) record.set('role', String(row.role))
        if (row.email) record.set('email', String(row.email))
        if (row.phone) record.set('phone', String(row.phone))
        if (row.linkedin) record.set('linkedin', String(row.linkedin))
        if (row.notes) record.set('notes', String(row.notes))
        const companyId = companyMap[String(row._key || '')]
        if (companyId) {
          try {
            e.app.findRecordById('companies', companyId)
            record.set('company', companyId)
            linked++
          } catch (_) {
            unlinked++
          }
        } else {
          unlinked++
        }
        e.app.save(record)
        imported++
      } catch (err) {
        failed++
        errors.push('linha ' + String(row._row || i + 1) + ': ' + (err.message || err))
      }
    }

    return e.json(200, {
      imported: imported,
      linked: linked,
      unlinked: unlinked,
      failed: failed,
      errors: errors,
    })
  },
  $apis.requireAuth('users'),
)

routerAdd(
  'POST',
  '/backend/v1/import/criteria',
  (e) => {
    const role = e.auth.getString('role')
    if (role !== 'admin' && role !== 'gerente') {
      throw new ForbiddenError('Apenas gerentes e administradores podem importar a base comercial')
    }

    const normalizeKey = (value) =>
      String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')

    const body = e.requestInfo().body || {}
    const rows = Array.isArray(body.rows) ? body.rows : []
    const overwriteCodes = body.overwrite_codes || []

    let imported = 0
    let updated = 0
    let failed = 0
    const errors = []
    const collection = e.app.findCollectionByNameOrId('score_criteria')
    const overwrite = {}
    for (let w = 0; w < overwriteCodes.length; w++) overwrite[overwriteCodes[w]] = true

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        let code = String(row.code || '').trim()
        let label = String(row.label || '').trim()
        if (!code && !label) continue
        if (!code) code = normalizeKey(label)
        if (!label) label = code
        const matches = e.app.findRecordsByFilter(
          'score_criteria',
          "code = '" + code + "'",
          '',
          1,
          0,
        )
        if (matches.length > 0) {
          if (!overwrite[code]) continue
          const existing = matches[0]
          existing.set('label', label)
          if (row.description) existing.set('description', String(row.description))
          if (row.order) existing.set('order', Number(row.order) || existing.getInt('order'))
          if (row.active !== undefined) existing.set('active', !!row.active)
          e.app.save(existing)
          updated++
        } else {
          const record = new Record(collection)
          record.set('code', code)
          record.set('label', label)
          if (row.description) record.set('description', String(row.description))
          record.set('order', Number(row.order) || i + 1)
          record.set('active', row.active === undefined ? true : !!row.active)
          e.app.save(record)
          imported++
        }
      } catch (err) {
        failed++
        errors.push('linha ' + String(row._row || i + 1) + ': ' + (err.message || err))
      }
    }

    return e.json(200, { imported: imported, updated: updated, failed: failed, errors: errors })
  },
  $apis.requireAuth('users'),
)

routerAdd(
  'POST',
  '/backend/v1/import/ranking',
  (e) => {
    const role = e.auth.getString('role')
    if (role !== 'admin' && role !== 'gerente') {
      throw new ForbiddenError('Apenas gerentes e administradores podem importar a base comercial')
    }

    const body = e.requestInfo().body || {}
    const rows = Array.isArray(body.rows) ? body.rows : []
    const companyMap = body.company_map || {} // rowKey -> company id
    const sellerMap = body.seller_map || {} // rowKey -> user id

    let imported = 0
    let skipped = 0
    let failed = 0
    const errors = []
    const collection = e.app.findCollectionByNameOrId('weekly_prospecting')

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        const week = String(row.week || '')
        if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) {
          failed++
          errors.push('linha ' + String(row._row || i + 1) + ': semana inválida (' + week + ')')
          continue
        }
        const companyId = companyMap[String(row._key || '')]
        if (!companyId) {
          skipped++
          continue
        }
        const existing = e.app.findRecordsByFilter(
          'weekly_prospecting',
          "week = '" + week + "' && company = '" + companyId + "'",
          '',
          1,
          0,
        )
        if (existing.length > 0) {
          skipped++
          continue
        }
        const record = new Record(collection)
        record.set('week', week)
        record.set('position', Number(row.position) || i + 1)
        record.set('company', companyId)
        record.set('main_trigger', String(row.main_trigger || ''))
        record.set('suggested_next_step', String(row.suggested_next_step || ''))
        const sellerId = sellerMap[String(row._key || '')]
        if (sellerId) {
          try {
            e.app.findRecordById('users', sellerId)
            record.set('seller', sellerId)
          } catch (_) {
            record.set('seller', e.auth.id)
          }
        } else {
          record.set('seller', e.auth.id)
        }
        if (row.planned_contact_date)
          record.set('planned_contact_date', String(row.planned_contact_date))
        record.set('approach_status', String(row.approach_status || 'planejado'))
        e.app.save(record)
        imported++
      } catch (err) {
        failed++
        errors.push('linha ' + String(row._row || i + 1) + ': ' + (err.message || err))
      }
    }

    return e.json(200, { imported: imported, skipped: skipped, failed: failed, errors: errors })
  },
  $apis.requireAuth('users'),
)

routerAdd(
  'POST',
  '/backend/v1/import/archive-samples',
  (e) => {
    const role = e.auth.getString('role')
    if (role !== 'admin' && role !== 'gerente') {
      throw new ForbiddenError('Apenas gerentes e administradores podem importar a base comercial')
    }

    const body = e.requestInfo().body || {}
    const ids = Array.isArray(body.ids) ? body.ids : []
    if (ids.length === 0) throw new BadRequestError('Nenhuma empresa informada')
    let archived = 0
    for (let i = 0; i < ids.length; i++) {
      try {
        const company = e.app.findRecordById('companies', String(ids[i]))
        if (company.getBool('archived')) continue
        company.set('archived', true)
        company.set('commercial_status', 'arquivado')
        e.app.save(company)
        archived++
      } catch (_) {
        // pula ids inválidos
      }
    }
    return e.json(200, { archived: archived })
  },
  $apis.requireAuth('users'),
)
