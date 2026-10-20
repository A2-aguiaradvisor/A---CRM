import type { RecordListOptions, RecordOptions } from 'pocketbase'
import pb from '@/lib/pocketbase/client'
import type {
  AppUser,
  Company,
  Contact,
  Opportunity,
  ScoreCriterion,
  ScoreSettings,
  WeeklyGoal,
  WeeklyProspecting,
} from '@/types/crm'

export type CompanyPayload = Partial<
  Omit<Company, 'id' | 'collectionId' | 'collectionName' | 'created' | 'updated' | 'expand'>
>

export const companiesService = {
  list: (page = 1, perPage = 25, options: RecordListOptions = {}) =>
    pb.collection('companies').getList<Company>(page, perPage, options),
  all: (options: RecordListOptions = {}) =>
    pb.collection('companies').getFullList<Company>(options),
  one: (id: string, options: RecordOptions = {}) =>
    pb.collection('companies').getOne<Company>(id, options),
  create: (data: CompanyPayload) => pb.collection('companies').create<Company>(data),
  update: (id: string, data: CompanyPayload) =>
    pb.collection('companies').update<Company>(id, data),
}

export const contactsService = {
  all: (options: RecordListOptions = {}) => pb.collection('contacts').getFullList<Contact>(options),
  create: (data: Partial<Contact>) => pb.collection('contacts').create<Contact>(data),
  update: (id: string, data: Partial<Contact>) =>
    pb.collection('contacts').update<Contact>(id, data),
  remove: (id: string) => pb.collection('contacts').delete(id),
}

export const opportunitiesService = {
  all: (options: RecordListOptions = {}) =>
    pb.collection('opportunities').getFullList<Opportunity>(options),
  create: (data: Partial<Opportunity>) => pb.collection('opportunities').create<Opportunity>(data),
  update: (id: string, data: Partial<Opportunity>) =>
    pb.collection('opportunities').update<Opportunity>(id, data),
}

export const weeklyService = {
  all: (options: RecordListOptions = {}) =>
    pb.collection('weekly_prospecting').getFullList<WeeklyProspecting>(options),
  create: (data: Partial<WeeklyProspecting>) =>
    pb.collection('weekly_prospecting').create<WeeklyProspecting>(data),
  update: (id: string, data: Partial<WeeklyProspecting>) =>
    pb.collection('weekly_prospecting').update<WeeklyProspecting>(id, data),
  remove: (id: string) => pb.collection('weekly_prospecting').delete(id),
  generate: (week: string, sellerIds?: string[]) =>
    pb.send<{ created: number; skipped: number; total: number }>(
      '/backend/v1/weekly-ranking/generate',
      {
        method: 'POST',
        body: { week, seller_ids: sellerIds },
      },
    ),
}

export const goalsService = {
  all: (options: RecordListOptions = {}) =>
    pb.collection('weekly_goals').getFullList<WeeklyGoal>(options),
  create: (data: Partial<WeeklyGoal>) => pb.collection('weekly_goals').create<WeeklyGoal>(data),
  update: (id: string, data: Partial<WeeklyGoal>) =>
    pb.collection('weekly_goals').update<WeeklyGoal>(id, data),
}

export const usersService = {
  all: (options: RecordListOptions = {}) => pb.collection('users').getFullList<AppUser>(options),
  create: (data: Record<string, unknown> | FormData) =>
    pb.collection('users').create<AppUser>(data),
  update: (id: string, data: Record<string, unknown> | FormData) =>
    pb.collection('users').update<AppUser>(id, data),
}

export const scoreService = {
  criteria: (options: RecordListOptions = {}) =>
    pb.collection('score_criteria').getFullList<ScoreCriterion>(options),
  settings: () => pb.collection('score_settings').getFirstListItem<ScoreSettings>(''),
  updateSettings: (id: string, data: Partial<ScoreSettings>) =>
    pb.collection('score_settings').update<ScoreSettings>(id, data),
  updateCriterion: (id: string, data: Partial<ScoreCriterion>) =>
    pb.collection('score_criteria').update<ScoreCriterion>(id, data),
}
