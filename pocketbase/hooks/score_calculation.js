onRecordCreate((e) => {
  const fields = ['fit_service', 'pain_signal', 'decision_access', 'recent_activity']
  const values = []
  for (let i = 0; i < fields.length; i++) {
    const value = e.record.getFloat(fields[i])
    if (value < 1 || value > 5) {
      e.record.set('score', null)
      e.record.set('priority', 'nao_avaliada')
      e.next()
      return
    }
    values.push(value)
  }
  let high = 75
  let medium = 50
  let low = 20
  const settings = e.app.findRecordsByFilter('score_settings', '', 'created', 1, 0)
  if (settings.length > 0) {
    high = settings[0].getFloat('high_threshold')
    medium = settings[0].getFloat('medium_threshold')
    low = settings[0].getFloat('low_threshold')
  }
  const score = Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 20)
  e.record.set('score', score)
  if (score >= high) e.record.set('priority', 'alta')
  else if (score >= medium) e.record.set('priority', 'media')
  else if (score >= low) e.record.set('priority', 'baixa')
  else e.record.set('priority', 'baixa')
  e.next()
}, 'companies')

onRecordUpdate((e) => {
  const fields = ['fit_service', 'pain_signal', 'decision_access', 'recent_activity']
  const values = []
  for (let i = 0; i < fields.length; i++) {
    const value = e.record.getFloat(fields[i])
    if (value < 1 || value > 5) {
      e.record.set('score', null)
      e.record.set('priority', 'nao_avaliada')
      e.next()
      return
    }
    values.push(value)
  }
  let high = 75
  let medium = 50
  let low = 20
  const settings = e.app.findRecordsByFilter('score_settings', '', 'created', 1, 0)
  if (settings.length > 0) {
    high = settings[0].getFloat('high_threshold')
    medium = settings[0].getFloat('medium_threshold')
    low = settings[0].getFloat('low_threshold')
  }
  const score = Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 20)
  e.record.set('score', score)
  if (score >= high) e.record.set('priority', 'alta')
  else if (score >= medium) e.record.set('priority', 'media')
  else if (score >= low) e.record.set('priority', 'baixa')
  else e.record.set('priority', 'baixa')
  e.next()
}, 'companies')
