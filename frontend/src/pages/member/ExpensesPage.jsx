import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import { PageLoader } from '../../components/ui/Spinner'
import { useToast } from '../../context/ToastContext'
import { currency, downloadBlob, shortDate } from '../../utils/format'

const EMPTY_FORM = { amount: '', category_id: '', expense_date: '', description: '' }

export default function ExpensesPage() {
  const { toast } = useToast()
  const [expenses, setExpenses] = useState([])
  const [total, setTotal]       = useState(0)
  const [page, setPage]         = useState(1)
  const [loading, setLoading]   = useState(true)
  const [categories, setCategories] = useState([])

  const [filters, setFilters] = useState({ search: '', category_id: '', month: '', year: '', sort_by: 'date', sort_order: 'desc' })
  const [modal, setModal]     = useState(null) // null | 'add' | 'edit' | 'delete'
  const [editing, setEditing] = useState(null)
  const [form, setForm]       = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [formTouched, setFormTouched] = useState({})
  const [saving, setSaving]   = useState(false)

  const PAGE_SIZE = 10

  useEffect(() => {
    api.categories.list().then(r => setCategories(r.data)).catch(() => {})
  }, [])

  const fetchExpenses = useCallback(() => {
    setLoading(true)
    const params = { page, page_size: PAGE_SIZE, ...filters }
    Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
    api.expenses.list(params)
      .then(r => { setExpenses(r.data.items); setTotal(r.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [page, filters])

  useEffect(() => { fetchExpenses() }, [fetchExpenses])

  const validateForm = (f) => {
    const e = {}
    if (!f.amount || isNaN(f.amount) || +f.amount <= 0) e.amount = 'Enter a positive amount'
    if (!f.category_id) e.category_id = 'Select a category'
    if (!f.expense_date) e.expense_date = 'Select a date'
    if (!f.description || f.description.trim().length < 1) e.description = 'Enter a description'
    if (f.description && f.description.length > 255) e.description = 'Max 255 characters'
    return e
  }

  const handleFormChange = (e) => {
    const next = { ...form, [e.target.name]: e.target.value }
    setForm(next)
    if (formTouched[e.target.name]) setFormErrors(validateForm(next))
  }

  const handleFormBlur = (field) => {
    setFormTouched(t => ({ ...t, [field]: true }))
    setFormErrors(validateForm(form))
  }

  const openAdd = () => {
    setForm(EMPTY_FORM); setFormErrors({}); setFormTouched({}); setEditing(null); setModal('add')
  }

  const openEdit = (exp) => {
    setForm({
      amount: String(exp.amount),
      category_id: String(exp.category_id),
      expense_date: exp.expense_date,
      description: exp.description,
    })
    setFormErrors({}); setFormTouched({}); setEditing(exp); setModal('edit')
  }

  const handleSave = async () => {
    setFormTouched({ amount: true, category_id: true, expense_date: true, description: true })
    const errs = validateForm(form)
    setFormErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    try {
      const payload = { ...form, amount: parseFloat(form.amount), category_id: parseInt(form.category_id) }
      if (editing) await api.expenses.update(editing.id, payload)
      else await api.expenses.create(payload)
      toast({ type: 'success', message: editing ? 'Expense updated' : 'Expense added' })
      setModal(null)
      fetchExpenses()
    } catch (err) {
      toast({ type: 'error', message: err.message })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setSaving(true)
    try {
      await api.expenses.delete(editing.id)
      toast({ type: 'success', message: 'Expense deleted' })
      setModal(null)
      fetchExpenses()
    } catch (err) {
      toast({ type: 'error', message: err.message })
    } finally {
      setSaving(false)
    }
  }

  const handleExport = async (fmt) => {
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const r = fmt === 'csv' ? await api.reports.csv(params) : await api.reports.pdf(params)
      const cd = r.headers['content-disposition'] || ''
      const name = cd.match(/filename="?([^"]+)"?/)?.[1] || `expenses.${fmt}`
      downloadBlob(r.data, name, fmt === 'csv' ? 'text/csv' : 'application/pdf')
    } catch (err) {
      toast({ type: 'error', message: err.message })
    }
  }

  const catName = (id) => categories.find(c => c.id === id)?.name || '—'

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Expenses</h1>
          <p className="text-sm text-gray-500">{total} records found</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => handleExport('csv')} className="btn-secondary text-xs py-1.5">↓ CSV</button>
          <button onClick={() => handleExport('pdf')} className="btn-secondary text-xs py-1.5">↓ PDF</button>
          <button onClick={openAdd} className="btn-primary">+ Add Expense</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <input className="input text-sm py-1.5 col-span-2" placeholder="Search description…" value={filters.search}
          onChange={e => { setFilters(f => ({ ...f, search: e.target.value })); setPage(1) }} />
        <select className="input text-sm py-1.5" value={filters.category_id}
          onChange={e => { setFilters(f => ({ ...f, category_id: e.target.value })); setPage(1) }}>
          <option value="">All categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input text-sm py-1.5" value={filters.month}
          onChange={e => { setFilters(f => ({ ...f, month: e.target.value })); setPage(1) }}>
          <option value="">All months</option>
          {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m,i)=><option key={i} value={i+1}>{m}</option>)}
        </select>
        <select className="input text-sm py-1.5" value={filters.sort_by}
          onChange={e => setFilters(f => ({ ...f, sort_by: e.target.value }))}>
          <option value="date">Sort: Date</option>
          <option value="amount">Sort: Amount</option>
        </select>
        <select className="input text-sm py-1.5" value={filters.sort_order}
          onChange={e => setFilters(f => ({ ...f, sort_order: e.target.value }))}>
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? <PageLoader /> : expenses.length === 0 ? (
          <EmptyState title="No expenses found" description="Add your first expense to get started."
            action={<button onClick={openAdd} className="btn-primary">+ Add Expense</button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Description</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Category</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">Amount</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {expenses.map(exp => (
                  <tr key={exp.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{shortDate(exp.expense_date)}</td>
                    <td className="px-4 py-3 text-gray-900 max-w-xs truncate">{exp.description}</td>
                    <td className="px-4 py-3">
                      <span className="badge bg-primary-50 text-primary-700">{catName(exp.category_id)}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{currency(exp.amount)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(exp)} className="btn-ghost p-1.5 text-gray-400 hover:text-primary-600">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                        </button>
                        <button onClick={() => { setEditing(exp); setModal('delete') }} className="btn-ghost p-1.5 text-gray-400 hover:text-red-600">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={setPage} />

      {/* Add/Edit Modal */}
      <Modal open={modal === 'add' || modal === 'edit'} onClose={() => setModal(null)}
        title={editing ? 'Edit Expense' : 'Add Expense'}>
        <div className="space-y-4">
          <div>
            <label className="label">Amount (₹)</label>
            <input name="amount" type="number" min="0.01" step="0.01"
              className={`input ${formTouched.amount && formErrors.amount ? 'input-error' : ''}`}
              value={form.amount} onChange={handleFormChange} onBlur={() => handleFormBlur('amount')} />
            {formTouched.amount && formErrors.amount && <p className="text-red-500 text-xs mt-1">{formErrors.amount}</p>}
          </div>
          <div>
            <label className="label">Category</label>
            <select name="category_id"
              className={`input ${formTouched.category_id && formErrors.category_id ? 'input-error' : ''}`}
              value={form.category_id} onChange={handleFormChange} onBlur={() => handleFormBlur('category_id')}>
              <option value="">Select category</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {formTouched.category_id && formErrors.category_id && <p className="text-red-500 text-xs mt-1">{formErrors.category_id}</p>}
          </div>
          <div>
            <label className="label">Date</label>
            <input name="expense_date" type="date"
              className={`input ${formTouched.expense_date && formErrors.expense_date ? 'input-error' : ''}`}
              value={form.expense_date} onChange={handleFormChange} onBlur={() => handleFormBlur('expense_date')} />
            {formTouched.expense_date && formErrors.expense_date && <p className="text-red-500 text-xs mt-1">{formErrors.expense_date}</p>}
          </div>
          <div>
            <label className="label">Description</label>
            <input name="description" type="text" maxLength={255}
              className={`input ${formTouched.description && formErrors.description ? 'input-error' : ''}`}
              placeholder="e.g. Groceries at Big Bazaar"
              value={form.description} onChange={handleFormChange} onBlur={() => handleFormBlur('description')} />
            {formTouched.description && formErrors.description && <p className="text-red-500 text-xs mt-1">{formErrors.description}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirm */}
      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete Expense" size="sm">
        <p className="text-sm text-gray-600 mb-6">Are you sure you want to delete this expense? This action cannot be undone.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="btn-danger">
            {saving ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
