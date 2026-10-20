import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BrandMark } from '@/components/BrandMark'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/lib/pocketbase/errors'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('vinicius_contabeis89@yahoo.com.br')
  const [password, setPassword] = useState('Skip@Pass')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email.trim(), password)
      const destination = (location.state as { from?: string } | null)?.from ?? '/'
      navigate(destination, { replace: true })
    } catch (err) {
      const message = getErrorMessage(err)
      setError(message === 'Failed to authenticate.' ? 'E-mail ou senha incorretos.' : message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#0E1C35] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(30deg, transparent 48%, #F2C94C 49%, #F2C94C 51%, transparent 52%), linear-gradient(150deg, transparent 48%, #F2C94C 49%, #F2C94C 51%, transparent 52%)',
            backgroundSize: '90px 156px',
          }}
        />
        <div className="relative">
          <BrandMark light />
        </div>
        <div className="relative max-w-xl pb-10">
          <div className="mb-7 h-1 w-16 rounded-full bg-[#F2C94C]" />
          <h1 className="font-heading text-4xl font-bold leading-tight xl:text-5xl">
            Inteligência comercial para controladoria estratégica
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-300">
            Transforme relacionamento, dados e oportunidades em decisões comerciais mais precisas.
          </p>
        </div>
        <p className="relative text-xs text-slate-400">A² Sales Intelligence · Aguiar Advisory</p>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <BrandMark />
          </div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#C59B20]">
            Bem-vindo de volta
          </p>
          <h2 className="mt-2 font-heading text-3xl font-bold text-[#0E1C35]">Acesse sua conta</h2>
          <p className="mt-2 text-sm text-slate-500">
            Entre para acompanhar seus leads e oportunidades.
          </p>

          {error && (
            <Alert variant="destructive" className="mt-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 pl-10"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Senha</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <div className="relative">
                <LockKeyhole className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 px-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              className="h-11 w-full bg-[#0E1C35] font-semibold hover:bg-[#12244A]"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                'Entrar'
              )}
            </Button>
          </form>
          <div className="mt-6 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">
            <strong>Acesso inicial:</strong> os dados de demonstração já estão preenchidos para
            facilitar a primeira entrada.
          </div>
        </div>
      </section>
    </main>
  )
}
