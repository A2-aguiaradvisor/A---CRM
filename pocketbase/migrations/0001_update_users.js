migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')

    if (!users.fields.getByName('role')) {
      users.fields.add(
        new SelectField({
          name: 'role',
          required: true,
          values: ['vendedor', 'gerente', 'admin'],
          maxSelect: 1,
        }),
      )
    }

    if (!users.fields.getByName('active')) {
      users.fields.add(
        new BoolField({
          name: 'active',
        }),
      )
    }

    users.authRule = 'active = true'
    users.listRule = "@request.auth.id != ''"
    users.viewRule = "@request.auth.id != ''"
    users.createRule = "@request.auth.role = 'admin'"
    users.updateRule =
      "@request.auth.role = 'admin' || (@request.auth.id = id && @request.body.role:changed = false && @request.body.active:changed = false)"
    users.deleteRule = "@request.auth.role = 'admin'"
    app.save(users)

    try {
      app.findAuthRecordByEmail('users', 'vinicius_contabeis89@yahoo.com.br')
    } catch (_) {
      const admin = new Record(users)
      admin.setEmail('vinicius_contabeis89@yahoo.com.br')
      admin.setPassword('Skip@Pass')
      admin.setVerified(true)
      admin.set('name', 'Vinícius Aguiar')
      admin.set('role', 'admin')
      admin.set('active', true)
      app.save(admin)
    }
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')

    try {
      const admin = app.findAuthRecordByEmail('users', 'vinicius_contabeis89@yahoo.com.br')
      app.delete(admin)
    } catch (_) {}

    if (users.fields.getByName('role')) {
      users.fields.removeByName('role')
    }
    if (users.fields.getByName('active')) {
      users.fields.removeByName('active')
    }

    users.authRule = ''
    users.listRule = 'id = @request.auth.id'
    users.viewRule = 'id = @request.auth.id'
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    users.deleteRule = 'id = @request.auth.id'
    app.save(users)
  },
)
