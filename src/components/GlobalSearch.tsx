import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, Search, UserRound } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { escapeFilter } from '@/lib/format'
import { companiesService, contactsService, opportunitiesService } from '@/services/crm'
import type { Company, Contact, Opportunity } from '@/types/crm'

export function GlobalSearch() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<{
    companies: Company[]
    contacts: Contact[]
    opportunities: Opportunity[]
  }>({ companies: [], contacts: [], opportunities: [] })
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults({ companies: [], contacts: [], opportunities: [] })
      return
    }
    const timer = window.setTimeout(async () => {
      setLoading(true)
      const term = escapeFilter(query.trim())
      try {
        const [companies, contacts, opportunities] = await Promise.all([
          companiesService.all({
            filter: `archived = false && (name ~ '${term}' || cnpj ~ '${term}' || main_contact_name ~ '${term}')`,
            sort: 'name',
            requestKey: null,
          }),
          contactsService.all({
            filter: `name ~ '${term}' || email ~ '${term}'`,
            expand: 'company',
            sort: 'name',
            requestKey: null,
          }),
          opportunitiesService.all({
            filter: `title ~ '${term}'`,
            expand: 'company',
            sort: '-updated',
            requestKey: null,
          }),
        ])
        setResults({
          companies: companies.slice(0, 4),
          contacts: contacts.slice(0, 4),
          opportunities: opportunities.slice(0, 4),
        })
      } catch {
        setResults({ companies: [], contacts: [], opportunities: [] })
      } finally {
        setLoading(false)
      }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query])
  const hasResults =
    results.companies.length + results.contacts.length + results.opportunities.length > 0
  function go(id?: string) {
    if (!id) return
    setQuery('')
    navigate(`/leads/${id}`)
  }
  return (
    <div className="relative w-full max-w-2xl">
      <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
      <Input
        ref={inputRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="h-9 border-slate-200 bg-slate-50 pl-9 pr-14 text-sm focus-visible:bg-white"
        placeholder="Buscar empresas, contatos ou oportunidades..."
      />
      <kbd className="pointer-events-none absolute right-2 top-2 hidden rounded border bg-white px-1.5 py-0.5 text-[10px] text-slate-400 sm:block">
        ⌘ K
      </kbd>
      {query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-11 z-50 max-h-[420px] overflow-auto rounded-xl border bg-white p-2 shadow-xl">
          {loading && <p className="p-3 text-sm text-slate-500">Buscando...</p>}
          {!loading && !hasResults && (
            <p className="p-3 text-sm text-slate-500">Nenhum resultado encontrado.</p>
          )}
          {results.companies.length > 0 && (
            <section>
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Empresas
              </p>
              {results.companies.map((item) => (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-50"
                >
                  <Building2 className="h-4 w-4 text-blue-600" />
                  <span>
                    <strong className="block text-sm">{item.name}</strong>
                    <small className="text-slate-500">
                      {item.segment || 'Segmento não informado'}
                    </small>
                  </span>
                </button>
              ))}
            </section>
          )}
          {results.contacts.length > 0 && (
            <section>
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Contatos
              </p>
              {results.contacts.map((item) => (
                <button
                  key={item.id}
                  onClick={() => go(item.company)}
                  className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-50"
                >
                  <UserRound className="h-4 w-4 text-amber-600" />
                  <span>
                    <strong className="block text-sm">{item.name}</strong>
                    <small className="text-slate-500">
                      {item.expand?.company?.name || item.email}
                    </small>
                  </span>
                </button>
              ))}
            </section>
          )}
          {results.opportunities.length > 0 && (
            <section>
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Oportunidades
              </p>
              {results.opportunities.map((item) => (
                <button
                  key={item.id}
                  onClick={() => go(item.company)}
                  className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-50"
                >
                  <Building2 className="h-4 w-4 text-violet-600" />
                  <span>
                    <strong className="block text-sm">{item.title}</strong>
                    <small className="text-slate-500">{item.expand?.company?.name}</small>
                  </span>
                </button>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
