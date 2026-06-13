import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import { PageLoader } from '../../components/ui/Spinner'
import { useToast } from '../../context/ToastContext'

const EMPTY_FORM = { name: '', description: '' }

export default function CategoriesPage() {
  const { toast }           = useToast()
  const [categories, setCategories] = useState([])
  const [loading, setLoading]       = useState(true)
  const [modal, setModal]   = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm]     = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [formTouched, setFormTouched] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)

  const fetch = () => {
    setLoading(true)
    api.categories.list().then(r => setCategories(r.data)).catch(() => {}).finally(() => setLoading(false))
  }
  useEffect(fetch, [])

  const validate = (f) => {
    const e = {}
    if (!f.name || f.name.trim().length < 1) e.name = 'Category name is required'
    if (f.name && f.name.length > 100) e.name = 'Max 100 characters'
    return e
  }

  const handleChange = (e) => {
    const next = { ...form, [e.target.name]: e.target.value }
    setForm(next)
    if (formTouched[e.target.name]) setFormErrors(validate(next))
  }
  const handleBlur = (f) => { setFormTouched(t => ({ ...t, [f]: true })); setFormErrors(validate(form)) }

  const openAdd = () => { setForm(EMPTY_FORM); setFormErrors({}); setFormTouched({}); setEditing(null); setModal('form') }
  const openEdit = (cat) => { setForm({ name: cat.name, description: cat.description || '' }); setFormErrors({}); setFormTouched({}); setEditing(cat); setModal('form') }

  const handleSave = async () => {
    setFormTouched({ name: true })
    const errs = validate(form)
    setFormErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      if (editing) await api.categories.update(editing.id, form)
      else await api.categories.create(form)
      toast({ type: 'success', message: editing ? 'Category updated' : 'Category created' })
      setModal(null); fetch()
    } catch (err) {
      toast({ type: 'error', message: err.message })
    } finally { setSaving(false) }
  }

  const handleDelete = async () => {
    setDeleting(editing.id)
    try {
      await api.categories.delete(editing.id)
      toast({ type: 'success', message: 'Category deleted' })
      setModal(null); fetch()
    } catch (err) {
      toast({ type: 'error', message: err.message })
    } finally { setDeleting(null) }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Categories</h1>
          <p className="text-sm text-gray-500">Manage expense categories for all members</p>
        </div>
        <button onClick={openAdd} className="btn-primary">+ New Category</button>
      </div>

      {loading ? <PageLoader /> : categories.length === 0 ? (
        <div className="card">
          <EmptyState title="No categories yet" description="Create categories for members to use when logging expenses."
            action={<button onClick={openAdd} className="btn-primary">+ New Category</button>} />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map(cat => (
            <div key={cat.id} className="card p-4 flex items-start justify-between hover:shadow-card-hover transition-shadow">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 text-sm truncate">{cat.name}</p>
                  {cat.description && <p className="text-xs text-gray-500 mt-0.5 truncate">{cat.description}</p>}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                <button onClick={() => openEdit(cat)} className="btn-ghost p-1.5 text-gray-400 hover:text-primary-600">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                </button>
                <button onClick={() => { setEditing(cat); setModal('delete') }} className="btn-ghost p-1.5 text-gray-400 hover:text-red-600">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modal === 'form'} onClose={() => setModal(null)} title={editing ? 'Edit Category' : 'New Category'} size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Name</label>
            <input name="name" type="text" maxLength={100}
              className={`input ${formTouched.name && formErrors.name ? 'input-error' : ''}`}
              placeholder="e.g. Groceries"
              value={form.name} onChange={handleChange} onBlur={() => handleBlur('name')} />
            {formTouched.name && formErrors.name && <p className="text-red-500 text-xs mt-1">{formErrors.name}</p>}
          </div>
          <div>
            <label className="label">Description <span className="text-gray-400 font-normal">(optional)</span></label>
            <textarea name="description" rows={2}
              className="input resize-none"
              placeholder="Brief description…"
              value={form.description} onChange={handleChange} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </Modal>

      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete Category" size="sm">
        <p className="text-sm text-gray-600 mb-6">
          Delete <strong>{editing?.name}</strong>? This will fail if any expenses are using this category.
        </p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
          <button onClick={handleDelete} disabled={!!deleting} className="btn-danger">{deleting ? 'Deleting…' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  )
}
