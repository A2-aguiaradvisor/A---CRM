import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import Layout from '@/components/Layout'
import { ProtectedRoute, RoleRoute } from '@/components/ProtectedRoute'
import { AuthProvider } from '@/contexts/AuthContext'
import { ForgotPassword, ResetPassword, VerifyEmail } from '@/pages/AuthRecovery'
import ComingSoon from '@/pages/ComingSoon'
import Contacts from '@/pages/Contacts'
import Index from '@/pages/Index'
import LeadDetail from '@/pages/LeadDetail'
import LeadNew from '@/pages/LeadNew'
import Leads from '@/pages/Leads'
import Login from '@/pages/Login'
import NotFound from '@/pages/NotFound'
import Settings from '@/pages/Settings'
import Users from '@/pages/Users'
import WeeklyProspecting from '@/pages/WeeklyProspecting'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Index />} />
              <Route path="leads" element={<Leads />} />
              <Route path="leads/novo" element={<LeadNew />} />
              <Route path="leads/:id" element={<LeadDetail />} />
              <Route path="contatos" element={<Contacts />} />
              <Route path="prospeccao-semanal" element={<WeeklyProspecting />} />
              <Route path="pipeline" element={<ComingSoon module="pipeline" />} />
              <Route path="atividades" element={<ComingSoon module="activities" />} />
              <Route path="propostas" element={<ComingSoon module="proposals" />} />
              <Route path="emails/campanhas" element={<ComingSoon module="campaigns" />} />
              <Route path="emails/templates" element={<ComingSoon module="templates" />} />
              <Route path="relatorios" element={<ComingSoon module="reports" />} />
              <Route element={<RoleRoute />}>
                <Route path="usuarios" element={<Users />} />
              </Route>
              <Route element={<RoleRoute adminOnly />}>
                <Route path="configuracoes" element={<Settings />} />
              </Route>
              <Route path="home" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Toaster />
      </AuthProvider>
    </BrowserRouter>
  )
}
