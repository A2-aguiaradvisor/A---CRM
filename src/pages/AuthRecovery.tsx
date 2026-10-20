import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BrandMark } from '@/components/BrandMark'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'

function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md">
        <BrandMark className="mb-8 justify-center" />
        {children}
      </div>
    </main>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    try {
      await pb.collection('users').requestPasswordReset(email)
    } catch {
      /* resposta neutra evita enumeração */
    }
    setSent(true)
    setLoading(false)
  }

  return (
    <PublicShell>
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-2xl text-[#0E1C35]">Recuperar acesso</CardTitle>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-5 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <p className="text-sm text-slate-600">
                Se o e-mail existir, enviaremos as instruções.
              </p>
              <Button asChild variant="outline">
                <Link to="/login">Voltar ao login</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <p className="text-sm text-slate-500">
                Informe seu e-mail para receber as instruções de redefinição.
              </p>
              <div className="space-y-2">
                <Label>E-mail</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Button className="w-full bg-[#0E1C35]" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enviar instruções
              </Button>
              <Button asChild variant="ghost" className="w-full">
                <Link to="/login">Cancelar</Link>
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </PublicShell>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.')
    if (password !== confirm) return setError('As senhas não conferem.')
    if (!token) return setError('Token de redefinição ausente ou inválido.')
    setLoading(true)
    try {
      await pb.collection('users').confirmPasswordReset(token, password, confirm)
      navigate('/login', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }
  return (
    <PublicShell>
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-2xl text-[#0E1C35]">Criar nova senha</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-5">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
              <p className="text-xs text-slate-500">Use no mínimo 8 caracteres.</p>
            </div>
            <div className="space-y-2">
              <Label>Confirmar nova senha</Label>
              <Input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
            <Button className="w-full bg-[#0E1C35]" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar nova senha
            </Button>
          </form>
        </CardContent>
      </Card>
    </PublicShell>
  )
}

export function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading')
  useEffect(() => {
    if (!token) {
      setState('error')
      return
    }
    pb.collection('users')
      .confirmVerification(token)
      .then(() => setState('success'))
      .catch(() => setState('error'))
  }, [token])
  return (
    <PublicShell>
      <Card>
        <CardContent className="pt-8 text-center">
          {state === 'loading' && (
            <>
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#0E1C35]" />
              <p className="mt-4 text-sm">Verificando seu e-mail...</p>
            </>
          )}
          {state === 'success' && (
            <>
              <ShieldCheck className="mx-auto h-12 w-12 text-emerald-600" />
              <h1 className="mt-4 font-heading text-xl font-bold">E-mail confirmado</h1>
              <p className="mt-2 text-sm text-slate-500">Sua conta está pronta para acesso.</p>
            </>
          )}
          {state === 'error' && (
            <>
              <Alert variant="destructive">
                <AlertDescription>Token inválido ou expirado.</AlertDescription>
              </Alert>
              <p className="mt-4 text-sm text-slate-500">
                Solicite um novo link ao administrador da sua conta.
              </p>
            </>
          )}
          <Button asChild className="mt-6 bg-[#0E1C35]">
            <Link to="/login">Ir para o login</Link>
          </Button>
        </CardContent>
      </Card>
    </PublicShell>
  )
}
