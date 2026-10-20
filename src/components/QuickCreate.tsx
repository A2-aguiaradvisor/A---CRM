import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BriefcaseBusiness, Building2, Plus, UserRoundPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ContactModal } from '@/components/ContactModal'
import { OpportunityModal } from '@/components/OpportunityModal'
import { companiesService } from '@/services/crm'
import type { Company } from '@/types/crm'

export function QuickCreate() {
  const navigate = useNavigate()
  const [chooser, setChooser] = useState<'contact' | 'opportunity' | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])
  const [selected, setSelected] = useState<Company | null>(null)
  const [popover, setPopover] = useState(false)
  async function open(type: 'contact' | 'opportunity') {
    setChooser(type)
    setSelected(null)
    setPopover(true)
    try {
      setCompanies(await companiesService.all({ sort: 'name', filter: 'archived = false' }))
    } catch {
      setCompanies([])
    }
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="h-9 bg-[#0E1C35] px-3 hover:bg-[#12244A]">
            <Plus className="mr-1.5 h-4 w-4" />
            Novo
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => navigate('/leads/novo')}>
            <Building2 className="mr-2 h-4 w-4" />
            Novo Lead
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open('contact')}>
            <UserRoundPlus className="mr-2 h-4 w-4" />
            Novo Contato
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open('opportunity')}>
            <BriefcaseBusiness className="mr-2 h-4 w-4" />
            Nova Oportunidade
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={!!chooser && !selected}
        onOpenChange={(value) => {
          if (!value) setChooser(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Selecione a empresa</DialogTitle>
            <DialogDescription>
              {chooser === 'contact'
                ? 'O contato será vinculado a uma empresa da base.'
                : 'A oportunidade será vinculada a uma empresa da base.'}
            </DialogDescription>
          </DialogHeader>
          <Popover open={popover} onOpenChange={setPopover}>
            <PopoverTrigger asChild>
              <Button variant="outline" role="combobox" className="w-full justify-start">
                Buscar empresa...
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
              <Command>
                <CommandInput placeholder="Digite o nome da empresa" />
                <CommandList>
                  <CommandEmpty>Nenhuma empresa encontrada.</CommandEmpty>
                  <CommandGroup>
                    {companies.map((company) => (
                      <CommandItem
                        key={company.id}
                        value={company.name}
                        onSelect={() => {
                          setSelected(company)
                          setPopover(false)
                        }}
                      >
                        {company.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </DialogContent>
      </Dialog>
      {selected && chooser === 'contact' && (
        <ContactModal
          open
          companyId={selected.id}
          onOpenChange={(value) => {
            if (!value) {
              setSelected(null)
              setChooser(null)
            }
          }}
        />
      )}
      {selected && chooser === 'opportunity' && (
        <OpportunityModal
          open
          companyId={selected.id}
          onOpenChange={(value) => {
            if (!value) {
              setSelected(null)
              setChooser(null)
            }
          }}
        />
      )}
    </>
  )
}
