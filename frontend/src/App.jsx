import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import AppLayout from './components/layout/AppLayout'

// Auth
import LoginPage    from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'

// Member
import MemberDashboard from './pages/member/MemberDashboard'
import ExpensesPage    from './pages/member/ExpensesPage'
import BudgetsPage     from './pages/member/BudgetsPage'

// Admin
import AdminDashboard   from './pages/admin/AdminDashboard'
import UsersPage        from './pages/admin/UsersPage'
import CategoriesPage   from './pages/admin/CategoriesPage'
import AdminExpensesPage from './pages/admin/AdminExpensesPage'

function RequireAuth({ children, role }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to="/" replace />
  return children
}

function RedirectHome() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return user.role === 'ADMIN'
    ? <Navigate to="/admin/dashboard" replace />
    : <Navigate to="/dashboard" replace />
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login"    element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Member routes */}
      <Route path="/" element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route index element={<RedirectHome />} />
        <Route path="dashboard" element={<RequireAuth role="MEMBER"><MemberDashboard /></RequireAuth>} />
        <Route path="expenses"  element={<RequireAuth role="MEMBER"><ExpensesPage /></RequireAuth>} />
        <Route path="budgets"   element={<RequireAuth role="MEMBER"><BudgetsPage /></RequireAuth>} />
      </Route>

      {/* Admin routes */}
      <Route path="/admin" element={<RequireAuth role="ADMIN"><AppLayout /></RequireAuth>}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="users"      element={<UsersPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="expenses"   element={<AdminExpensesPage />} />
      </Route>

      <Route path="*" element={<RedirectHome />} />
    </Routes>
  )
}
