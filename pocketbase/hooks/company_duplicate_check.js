onRecordCreateRequest((e) => {
  const cnpj = e.record.getString('cnpj').replace(/\D/g, '')
  e.record.set('cnpj', cnpj)
  e.record.set('possible_duplicate', false)
  e.record.set('duplicate_of', '')

  if (cnpj) {
    const matches = e.app.findRecordsByFilter('companies', "cnpj = '" + cnpj + "'", '', 5, 0)
    if (matches.length > 0) {
      throw new BadRequestError('Empresa já cadastrada com este CNPJ', {
        cnpj: new ValidationError('duplicate_cnpj', 'Empresa já cadastrada com este CNPJ'),
      })
    }
  } else {
    const normalize = (value) =>
      String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\b(sa|s a|ltda|eireli|me|mei)\b/g, ' ')
        .replace(/[^a-z0-9]/g, '')
    const similarity = (a, b) => {
      if (!a || !b) return 0
      const previous = []
      const current = []
      for (let j = 0; j <= b.length; j++) previous[j] = j
      for (let i = 1; i <= a.length; i++) {
        current[0] = i
        for (let j = 1; j <= b.length; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1
          current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost)
        }
        for (let j = 0; j <= b.length; j++) previous[j] = current[j]
      }
      return 1 - previous[b.length] / Math.max(a.length, b.length)
    }
    const name = normalize(e.record.getString('name'))
    if (name.length >= 3) {
      const companies = e.app.findRecordsByFilter('companies', 'archived = false', 'name', 5000, 0)
      let best = null
      let score = 0
      for (let i = 0; i < companies.length; i++) {
        const value = similarity(name, normalize(companies[i].getString('name')))
        if (value >= 0.85 && value > score) {
          best = companies[i]
          score = value
        }
      }
      if (best) {
        e.record.set('possible_duplicate', true)
        e.record.set('duplicate_of', best.id)
      }
    }
  }
  e.next()
}, 'companies')

onRecordUpdateRequest((e) => {
  const cnpj = e.record.getString('cnpj').replace(/\D/g, '')
  e.record.set('cnpj', cnpj)

  if (cnpj) {
    const matches = e.app.findRecordsByFilter('companies', "cnpj = '" + cnpj + "'", '', 5, 0)
    for (let i = 0; i < matches.length; i++) {
      if (matches[i].id !== e.record.id) {
        throw new BadRequestError('Empresa já cadastrada com este CNPJ', {
          cnpj: new ValidationError('duplicate_cnpj', 'Empresa já cadastrada com este CNPJ'),
        })
      }
    }
  } else if (!e.record.getBool('possible_duplicate')) {
    const normalize = (value) =>
      String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\b(sa|s a|ltda|eireli|me|mei)\b/g, ' ')
        .replace(/[^a-z0-9]/g, '')
    const similarity = (a, b) => {
      if (!a || !b) return 0
      const previous = []
      const current = []
      for (let j = 0; j <= b.length; j++) previous[j] = j
      for (let i = 1; i <= a.length; i++) {
        current[0] = i
        for (let j = 1; j <= b.length; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1
          current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost)
        }
        for (let j = 0; j <= b.length; j++) previous[j] = current[j]
      }
      return 1 - previous[b.length] / Math.max(a.length, b.length)
    }
    const name = normalize(e.record.getString('name'))
    const companies = e.app.findRecordsByFilter('companies', 'archived = false', 'name', 5000, 0)
    let best = null
    let score = 0
    for (let i = 0; i < companies.length; i++) {
      if (companies[i].id === e.record.id) continue
      const value = similarity(name, normalize(companies[i].getString('name')))
      if (value >= 0.85 && value > score) {
        best = companies[i]
        score = value
      }
    }
    if (best) {
      e.record.set('possible_duplicate', true)
      e.record.set('duplicate_of', best.id)
    }
  }
  e.next()
}, 'companies')
