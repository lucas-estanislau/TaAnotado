import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'

import Login from './pages/Login'
import Home from './pages/Home'
import NewDebt from './pages/NewDebt'
import ReceivePayment from './pages/ReceivePayment'
import Customers from './pages/Customers'
import CustomerForm from './pages/CustomerForm'
import CustomerDetail from './pages/CustomerDetail'
import Metrics from './pages/Metrics'
import TransactionHistory from './pages/TransactionHistory'
import NotFound from './pages/NotFound'
import BottomNav from './components/BottomNav'
import ProtectedRoute from './components/ProtectedRoute'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'

const ROUTES_WITHOUT_BOTTOM_NAV = ['/login']

function AppLayout() {
  const location = useLocation()
  // Esconde a barra no Login; exibe nas rotas válidas e no detalhe dinâmico do cliente
  const isInternalRoute =
    location.pathname === '/' ||
    location.pathname.startsWith('/home') ||
    location.pathname.startsWith('/customers') ||
    location.pathname.startsWith('/new-debt') ||
    location.pathname.startsWith('/receive-payment') ||
    location.pathname.startsWith('/metrics') ||
    location.pathname.startsWith('/transactions')

  const showBottomNav = !ROUTES_WITHOUT_BOTTOM_NAV.includes(location.pathname) && isInternalRoute

  return (
    <div className="min-h-screen bg-slate-200 flex justify-center">
      {/* pb-[92px] evita que o conteúdo final da tela fique escondido atrás do menu fixo */}
      <div className={`w-full max-w-[448px] min-h-screen bg-slate-50 shadow-lg relative ${showBottomNav ? 'pb-[92px]' : ''}`}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<Home />} />
            <Route path="/new-debt" element={<NewDebt />} />
            <Route path="/receive-payment" element={<ReceivePayment />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/customers/new" element={<CustomerForm />} />
            <Route path="/customers/:id/editar" element={<CustomerForm />} />
            <Route path="/customers/:id" element={<CustomerDetail />} />
            <Route path="/metrics" element={<Metrics />} />
            <Route path="/transactions" element={<TransactionHistory />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>

        {showBottomNav && <BottomNav />}
      </div>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  )
}

export default App