import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { RecordAuthResponse } from 'pocketbase'
import pb from '@/lib/pocketbase/client'
import type { AppUser, UserRole } from '@/types/crm'

interface AuthContextValue {
  user: AppUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<RecordAuthResponse<AppUser>>
  logout: () => void
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>((pb.authStore.record as AppUser | null) ?? null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!pb.authStore.isValid) {
      setUser(null)
      return
    }
    try {
      const result = await pb.collection('users').authRefresh<AppUser>()
      if (!result.record.active) {
        pb.authStore.clear()
        throw new Error('Seu acesso está inativo. Fale com um administrador.')
      }
      setUser(result.record)
    } catch (error) {
      pb.authStore.clear()
      setUser(null)
      throw error
    }
  }, [])

  useEffect(() => {
    const unsubscribe = pb.authStore.onChange(
      (_token, record) => setUser(record as AppUser | null),
      true,
    )
    Promise.resolve()
      .then(async () => {
        if (pb.authStore.isValid) await refresh()
      })
      .catch(() => undefined)
      .finally(() => setLoading(false))
    return unsubscribe
  }, [refresh])

  const login = useCallback(async (email: string, password: string) => {
    const result = await pb.collection('users').authWithPassword<AppUser>(email, password)
    if (!result.record.active) {
      pb.authStore.clear()
      throw new Error('Seu acesso está inativo. Fale com um administrador.')
    }
    setUser(result.record)
    return result
  }, [])

  const logout = useCallback(() => {
    pb.authStore.clear()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth deve ser usado dentro de AuthProvider')
  return value
}

export function usePermissions() {
  const { user } = useAuth()
  return useMemo(() => {
    const role = user?.role as UserRole | undefined
    return {
      role,
      isAdmin: role === 'admin',
      isManager: role === 'gerente' || role === 'admin',
      canManageUsers: role === 'gerente' || role === 'admin',
      canAssignOwners: role === 'gerente' || role === 'admin',
      canGenerateRanking: role === 'gerente' || role === 'admin',
      canConfigure: role === 'admin',
    }
  }, [user])
}
