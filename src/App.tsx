import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/contexts/AuthContext'
import { WikiLinkProvider } from '@/contexts/WikiLinkContext'
import { DarkModeProvider } from '@/contexts/DarkModeContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { Login } from '@/pages/Login'
import { PrimeiroAcesso } from '@/pages/PrimeiroAcesso'
import { DiarioHome } from '@/pages/diario/Home'
import { DiarioProjetoPage } from '@/pages/diario/Projeto'
import { Bookmarks } from '@/pages/Bookmarks'
import { Fichamentos } from '@/pages/Fichamentos'
import { Planos } from '@/pages/Planos'
import { ListasHome } from '@/pages/listas/Home'
import { ListaProjetoPage } from '@/pages/listas/Projeto'
import { Tarefas } from '@/pages/Tarefas'
import { MapaConhecimento } from '@/pages/MapaConhecimento'
import { Revisoes } from '@/pages/Revisoes'
import { Submissoes } from '@/pages/Submissoes'
import { RevisoesLiteraturaHome } from '@/pages/revisoes-literatura/Home'
import { RevisaoLiteraturaProjeto } from '@/pages/revisoes-literatura/Projeto'
import { ChangelogPage } from '@/pages/Changelog'
import { NotFound } from '@/pages/NotFound'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60 * 5, retry: 1 } },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DarkModeProvider>
      <AuthProvider>
        <HashRouter>
          <WikiLinkProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/primeiro-acesso" element={<PrimeiroAcesso />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/diario" replace />} />
              <Route path="/diario" element={<DiarioHome />} />
              <Route path="/diario/:projetoId" element={<DiarioProjetoPage />} />
              <Route path="/bookmarks" element={<Bookmarks />} />
              <Route path="/fichamentos" element={<Fichamentos />} />
              <Route path="/revisoes" element={<Revisoes />} />
              <Route path="/planos" element={<Planos />} />
              <Route path="/submissoes" element={<Submissoes />} />
              <Route path="/listas" element={<ListasHome />} />
              <Route path="/listas/:projetoId" element={<ListaProjetoPage />} />
              <Route path="/tarefas" element={<Tarefas />} />
              <Route path="/revisoes-literatura" element={<RevisoesLiteraturaHome />} />
              <Route path="/revisoes-literatura/:projetoId" element={<RevisaoLiteraturaProjeto />} />
              <Route path="/proximas-leituras" element={<Navigate to="/revisoes-literatura" replace />} />
              <Route path="/mapa" element={<MapaConhecimento />} />
              <Route path="/changelog" element={<ChangelogPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          </WikiLinkProvider>
        </HashRouter>
      </AuthProvider>
      </DarkModeProvider>
    </QueryClientProvider>
  )
}
