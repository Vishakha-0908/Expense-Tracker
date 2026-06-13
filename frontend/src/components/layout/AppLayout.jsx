import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'

const MEMBER_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: IconDashboard },
  { to: '/expenses',  label: 'Expenses',  icon: IconExpenses  },
  { to: '/budgets',   label: 'Budgets',   icon: IconBudgets   },
]

const ADMIN_NAV = [
  { to: '/admin/dashboard',  label: 'Dashboard',  icon: IconDashboard },
  { to: '/admin/users',      label: 'Members',    icon: IconUsers     },
  { to: '/admin/categories', label: 'Categories', icon: IconCategory  },
  { to: '/admin/expenses',   label: 'Expenses',   icon: IconExpenses  },
]

export default function AppLayout() {
  const { user, logout } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const avatarRef = useRef(null)
  const nav = user?.role === 'ADMIN' ? ADMIN_NAV : MEMBER_NAV

  useEffect(() => {
    if (!avatarOpen) return
    function handleClickOutside(e) {
      if (avatarRef.current && !avatarRef.current.contains(e.target)) {
        setAvatarOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [avatarOpen])

  const handleLogout = () => { logout(); navigate('/login') }

  // Derive explicit class strings based on dark state (avoids Tailwind purge issues)
  const bg       = dark ? 'bg-gray-900' : 'bg-gray-50'
  const sidebar  = dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'
  const divider  = dark ? 'border-gray-700' : 'border-gray-100'
  const header   = dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'
  const logoText = dark ? 'text-gray-100' : 'text-gray-900'
  const logoAccent = dark ? 'text-primary-400' : 'text-primary-600'

  return (
    <div className={`flex h-screen ${bg} overflow-hidden`}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/30 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-30 w-64 ${sidebar} border-r flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:relative lg:translate-x-0 lg:flex
      `}>
        {/* Logo */}
        <div className={`flex items-center gap-3 px-6 py-5 border-b ${divider}`}>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <span className={`font-semibold ${logoText} text-sm leading-tight`}>
            Family Expense<br />
            <span className={`${logoAccent} font-bold text-base`}>Tracker</span>
          </span>
        </div>

        {/* Role badge */}
        <div className={`px-6 py-3 border-b ${divider}`}>
          <span className={user?.role === 'ADMIN' ? 'badge-admin' : 'badge-member'}>
            {user?.role}
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => {
                if (isActive) {
                  return dark
                    ? 'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium bg-primary-900 text-primary-300 transition-colors'
                    : 'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium bg-primary-50 text-primary-700 transition-colors'
                }
                return dark
                  ? 'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition-colors'
                  : 'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors'
              }}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div className={`px-3 py-4 border-t ${divider}`}>
          <button
            onClick={handleLogout}
            className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              dark
                ? 'text-gray-400 hover:bg-red-900/30 hover:text-red-400'
                : 'text-gray-600 hover:bg-red-50 hover:text-red-600'
            }`}
          >
            <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className={`${header} border-b px-4 lg:px-6 py-4 flex items-center gap-4 flex-shrink-0`}>
          <button
            className={`lg:hidden p-1 ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => setSidebarOpen(true)}
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="flex-1" />

          {/* Dark / Light toggle */}
          <button
            onClick={toggle}
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`p-2 rounded-lg transition-colors ${
              dark
                ? 'text-amber-400 hover:bg-gray-700'
                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
            }`}
          >
            {dark ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>

          {/* Avatar with dropdown */}
          <div className="relative" ref={avatarRef}>
            <button
              onClick={() => setAvatarOpen(o => !o)}
              title="Account info"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 ${
                dark ? 'bg-primary-900 hover:bg-primary-800' : 'bg-primary-100 hover:bg-primary-200'
              }`}
            >
              <span className={`text-sm font-semibold select-none ${dark ? 'text-primary-300' : 'text-primary-700'}`}>
                {user?.name ? user.name.charAt(0).toUpperCase() : user?.role?.charAt(0)}
              </span>
            </button>

            {avatarOpen && (
              <div className={`absolute right-0 top-11 z-50 w-64 rounded-xl shadow-lg border py-3 ${
                dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'
              }`}>
                {/* Avatar + name block */}
                <div className={`flex items-center gap-3 px-4 pb-3 border-b ${dark ? 'border-gray-700' : 'border-gray-100'}`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    dark ? 'bg-primary-900' : 'bg-primary-100'
                  }`}>
                    <span className={`text-base font-bold select-none ${dark ? 'text-primary-300' : 'text-primary-700'}`}>
                      {user?.name ? user.name.charAt(0).toUpperCase() : user?.role?.charAt(0)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold truncate ${dark ? 'text-gray-100' : 'text-gray-900'}`}>
                      {user?.name || '—'}
                    </p>
                    <p className={`text-xs truncate ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                      {user?.email || '—'}
                    </p>
                  </div>
                </div>
                {/* Role row */}
                <div className="px-4 pt-2.5">
                  <span className={user?.role === 'ADMIN' ? 'badge-admin' : 'badge-member'}>
                    {user?.role}
                  </span>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

// ── Icons ────────────────────────────────────────────────────────────────────
function IconDashboard({ className }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
}
function IconExpenses({ className }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
}
function IconBudgets({ className }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
}
function IconUsers({ className }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
}
function IconCategory({ className }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
}
