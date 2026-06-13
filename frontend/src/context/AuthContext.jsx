import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('user')) } catch { return null }
  })
  const [loading, setLoading] = useState(false)

  const login = useCallback(async (email, password) => {
    setLoading(true)
    try {
      const { data } = await api.auth.login({ email, password })
      sessionStorage.setItem('access_token', data.access_token)
      // Decode payload to get user info
      const payload = JSON.parse(atob(data.access_token.split('.')[1]))
      const userObj = { user_id: parseInt(payload.sub), role: payload.role, name: payload.name || '', email: payload.email || '' }
      sessionStorage.setItem('user', JSON.stringify(userObj))
      setUser(userObj)
      return userObj
    } finally {
      setLoading(false)
    }
  }, [])

  const register = useCallback(async (name, email, password) => {
    setLoading(true)
    try {
      const { data } = await api.auth.register({ name, email, password })
      return data
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    sessionStorage.removeItem('access_token')
    sessionStorage.removeItem('user')
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
