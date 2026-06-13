import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import Spinner from '../../components/ui/Spinner'

export default function RegisterPage() {
  const { register, loading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [form, setForm]     = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})

  const validate = (f) => {
    const e = {}
    if (!f.name || f.name.trim().length < 2) e.name = 'Name must be at least 2 characters'
    if (!f.email) e.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(f.email)) e.email = 'Enter a valid email'
    if (!f.password || f.password.length < 8) e.password = 'Password must be at least 8 characters'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match'
    return e
  }

  const handleBlur = (field) => {
    setTouched((t) => ({ ...t, [field]: true }))
    setErrors(validate(form))
  }

  const handleChange = (e) => {
    const next = { ...form, [e.target.name]: e.target.value }
    setForm(next)
    if (touched[e.target.name]) setErrors(validate(next))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setTouched({ name: true, email: true, password: true, confirm: true })
    const errs = validate(form)
    setErrors(errs)
    if (Object.keys(errs).length) return

    try {
      await register(form.name.trim(), form.email, form.password)
      toast({ type: 'success', message: 'Account created! Please sign in.' })
      navigate('/login')
    } catch (err) {
      toast({ type: 'error', message: err.message })
    }
  }

  const isValid = Object.keys(validate(form)).length === 0

  return (
    <div className="min-h-screen flex">
      {/* Left panel — same branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900 flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="absolute rounded-full border border-white/30"
              style={{ width: `${(i+1)*120}px`, height: `${(i+1)*120}px`, top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />
          ))}
        </div>
        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <span className="text-white font-bold text-lg">Family Expense Tracker</span>
        </div>
        <div className="relative">
          <h1 className="text-4xl font-bold text-white leading-snug mb-4">Join your family's finances.</h1>
          <p className="text-primary-200 text-base leading-relaxed">
            Register as a family member to start tracking your personal expenses and set monthly budgets.
          </p>
        </div>
        <p className="relative text-primary-300 text-xs">© 2026 Family Expense Tracker</p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Create account</h2>
            <p className="text-gray-500 text-sm mt-1">Join your family's expense tracker</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {[
              { id: 'name',     label: 'Full Name',        type: 'text',     placeholder: 'Priya Sharma' },
              { id: 'email',    label: 'Email',            type: 'email',    placeholder: 'you@example.com' },
              { id: 'password', label: 'Password',         type: 'password', placeholder: '8+ characters' },
              { id: 'confirm',  label: 'Confirm Password', type: 'password', placeholder: 'Repeat password' },
            ].map(({ id, label, type, placeholder }) => (
              <div key={id}>
                <label htmlFor={id} className="label">{label}</label>
                <input
                  id={id} name={id} type={type}
                  className={`input ${touched[id] && errors[id] ? 'input-error' : ''}`}
                  placeholder={placeholder}
                  value={form[id]}
                  onChange={handleChange}
                  onBlur={() => handleBlur(id)}
                />
                {touched[id] && errors[id] && (
                  <p className="text-red-500 text-xs mt-1">{errors[id]}</p>
                )}
              </div>
            ))}

            <button
              type="submit"
              disabled={loading || !isValid}
              className="btn-primary w-full py-2.5 mt-2"
            >
              {loading ? <Spinner className="w-4 h-4" /> : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
