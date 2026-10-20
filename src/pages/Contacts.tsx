import { useEffect, useState } from 'react'
import { Mail, Phone, Search, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/PageHeader'
import { contactsService } from '@/services/crm'
import type { Contact } from '@/types/crm'

export default function Contacts() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [query, setQuery] = useState('')
  useEffect(() => {
    contactsService
      .all({ sort: 'name', expand: 'company' })
      .then(setContacts)
      .catch(() => setContacts([]))
  }, [])
  const filtered = contacts.filter((x) =>
    `${x.name} ${x.role} ${x.email} ${x.expand?.company?.name}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  )
  return (
    <div className="space-y-5">
      <PageHeader
        title="Contatos"
        description="Pessoas vinculadas às empresas da sua base comercial."
      />
      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <Input
          className="bg-white pl-9"
          placeholder="Buscar contato, cargo, empresa ou e-mail..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center text-slate-500">
            <UserRound className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p>Nenhum contato encontrado.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((contact) => (
            <Card key={contact.id} className="border-slate-200 shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <Link
                      to={`/leads/${contact.company}`}
                      className="font-heading text-base font-bold text-[#0E1C35] hover:underline"
                    >
                      {contact.name}
                    </Link>
                    <p className="text-sm text-slate-500">
                      {contact.role || 'Cargo não informado'}
                    </p>
                    <p className="mt-1 text-xs font-medium text-blue-700">
                      {contact.expand?.company?.name}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {contact.is_primary && (
                      <Badge className="bg-blue-100 text-blue-700">Principal</Badge>
                    )}
                    {contact.status === 'historico' && <Badge variant="secondary">Histórico</Badge>}
                  </div>
                </div>
                <div className="mt-4 space-y-2 text-xs text-slate-500">
                  {contact.email && (
                    <p className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5" />
                      {contact.email}
                    </p>
                  )}
                  {contact.phone && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5" />
                      {contact.phone}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
