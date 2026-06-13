import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import { PageLoader } from '../../components/ui/Spinner'
import { useToast } from '../../context/ToastContext'
import { currency, currentMonthYear, monthLabel } from '../../utils/format'

const STATUS_CLASS = { OK: 'badge-ok', WARNING: 'badge-warning', EXCEEDED: 'badge-exceeded' }
const BAR_COLOR    = { OK: 'bg-emerald-500', WARNING: 'bg-amber-500', EXCEEDED: 'bg-red-500' }

export default function BudgetsPage() {
  const { toast }           = useToast()
  const { month, year }     = currentMonthYear()
  const [sel, setSel]       = useState({ month, year })
  const [budgets, setBudgets] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal]   = useState(false)
  const [form, setForm]     = useState({ category_id: '', monthly_limit: '' })
  const [formErrors, setFormErrors] = useState({})
  const [formTouched, setFormTouched] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.categories.list().then(r => setCategories(r.data)).catch(() => {})
  }, [])

  const fetchBudgets = useCallback(() => {
    setLoading(true)
    api.budgets.list({ month: sel.month, year: sel.year })
      .then(r => setBudgets(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [sel.month, sel.year])

  useEffect(() => { fetchBudgets() }, [fetchBudgets])

  const validate = (f) => {
    const e = {}
    if (!f.category_id) e.category_id = 'Select a category'
    if (!f.monthly_limit || isNaN(f.monthly_limit) || +f.monthly_limit <= 0) e.monthly_limit = 'Enter a positive amount'
    return e
  }

  const handleChange = (e) => {
    const next = { ...form, [e.target.name]: e.target.value }
    setForm(next)
    if (formTouched[e.target.name]) setFormErrors(validate(next))
  }

  const handleBlur = (field) => {
    setFormTouched(t => ({ ...t, [field]: true }))
    setFormErrors(validate(form))
  }

  const handleSave = async () => {
    setFormTouched({ category_id: true, monthly_limit: true })
    const errs = validate(form)
    setFormErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    try {
      await api.budgets.upsert({
        category_id: parseInt(form.category_id),
        monthly_limit: parseFloat(form.monthly_limit),
        month: sel.month,
        year: sel.year,
      })
      toast({ type: 'success', message: 'Budget saved' })
      setModal(false)
      fetchBudgets()
    } catch (err) {
      toast({ type: 'error', message: err.message })
    } finally {
      setSaving(false)
    }
  }

  const openModal = (budget) => {
    setForm({
      category_id: budget ? String(budget.category_id) : '',
      monthly_limit: budget ? String(budget.monthly_limit) : '',
    })
    setFormErrors({}); setFormTouched({}); setModal(true)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Budgets</h1>
          <p className="text-sm text-gray-500">Monthly spending limits by category</p>
        </div>
        <div className="flex items-center gap-3">
          <MonthPicker value={sel} onChange={setSel} />
          <button onClick={() => openModal(null)} className="btn-primary">+ Set Budget</button>
        </div>
      </div>

      {loading ? <PageLoader /> : budgets.length === 0 ? (
        <div className="card">
          <EmptyState title="No budgets set" description={`Set spending limits for ${monthLabel(sel.year, sel.month)}.`}
            action={<button onClick={() => openModal(null)} className="btn-primary">+ Set Budget</button>} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {budgets.map((b) => (
            <BudgetCard key={b.id} budget={b} onEdit={() => openModal(b)} />
          ))}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Set Budget" size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Category</label>
            <select name="category_id"
              className={`input ${formTouched.category_id && formErrors.category_id ? 'input-error' : ''}`}
              value={form.category_id} onChange={handleChange} onBlur={() => handleBlur('category_id')}>
              <option value="">Select category</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {formTouched.category_id && formErrors.category_id && <p className="text-red-500 text-xs mt-1">{formErrors.category_id}</p>}
          </div>
          <div>
            <label className="label">Monthly Limit (₹) — {monthLabel(sel.year, sel.month)}</label>
            <input name="monthly_limit" type="number" min="0.01" step="0.01"
              className={`input ${formTouched.monthly_limit && formErrors.monthly_limit ? 'input-error' : ''}`}
              value={form.monthly_limit} onChange={handleChange} onBlur={() => handleBlur('monthly_limit')} />
            {formTouched.monthly_limit && formErrors.monthly_limit && <p className="text-red-500 text-xs mt-1">{formErrors.monthly_limit}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save Budget'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function BudgetCard({ budget: b, onEdit }) {
  const pct = Math.min(b.utilization_pct, 100)
  return (
    <div className="card p-5 space-y-3 hover:shadow-card-hover transition-shadow">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-gray-900 text-sm">{b.category_name}</span>
        <div className="flex items-center gap-2">
          <span className={STATUS_CLASS[b.budget_status]}>{b.budget_status}</span>
          <button onClick={onEdit} className="text-gray-400 hover:text-primary-600 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex justify-between text-xs text-gray-500 mb-1.5">
          <span>Spent: {currency(b.total_spent)}</span>
          <span>{b.utilization_pct.toFixed(1)}%</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${BAR_COLOR[b.budget_status]}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="flex justify-between text-xs">
        <span className="text-gray-500">Limit: <span className="font-medium text-gray-700">{currency(b.monthly_limit)}</span></span>
        <span className={b.remaining < 0 ? 'text-red-600 font-medium' : 'text-emerald-600 font-medium'}>
          {b.remaining < 0 ? `Over by ${currency(Math.abs(b.remaining))}` : `${currency(b.remaining)} left`}
        </span>
      </div>
    </div>
  )
}

function MonthPicker({ value, onChange }) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const years  = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i)
  return (
    <div className="flex items-center gap-2">
      <select value={value.month} onChange={e => onChange({ ...value, month: +e.target.value })} className="input py-1.5 text-sm w-28">
        {months.map((m, i) => <option key={i} value={i+1}>{m}</option>)}
      </select>
      <select value={value.year} onChange={e => onChange({ ...value, year: +e.target.value })} className="input py-1.5 text-sm w-24">
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  )
}
