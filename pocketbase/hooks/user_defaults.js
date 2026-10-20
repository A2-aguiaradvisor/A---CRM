onRecordCreateRequest((e) => {
  const body = e.requestInfo().body || {}
  if (body.role === undefined || body.role === '') {
    e.record.set('role', 'vendedor')
  }
  if (body.active === undefined) {
    e.record.set('active', true)
  }
  e.next()
}, 'users')
