onRecordCreate((e) => {
  if (!e.record.getString('stage_changed_at')) {
    e.record.set('stage_changed_at', new Date().toISOString())
  }
  e.next()
}, 'opportunities')

onRecordUpdate((e) => {
  const previousStage = e.record.original().getString('stage')
  const currentStage = e.record.getString('stage')
  if (previousStage !== currentStage) {
    e.record.set('stage_changed_at', new Date().toISOString())
  }
  e.next()
}, 'opportunities')
