import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { PageLoader } from '../../components/ui/Spinner'
import { useToast } from '../../context/ToastContext'
import { currency, downloadBlob, shortDate } from '../../utils/format'

export default function AdminExpensesPage() {
  const { toast } = useToast()
  const [expenses, setExpenses] = useState([])
  const [total, setTotal]       = useState(0)
  const [page, setPage]         = useState(1)
  const [loading, setLoading]   = useState(true)
  const [categories, setCategories] = useState([])
  const [users, setUsers]           = useState([])
  const [filters, setFilters] = useState({ search: '', category_id: '', filter_user_id: '', month: '', year: '', sort_by: 'date', sort_order: 'desc' })
  const PAGE_SIZE = 15

  useEffect(() => {
    api.categories.list().then(r => setCategories(r.data)).catch(() => {})
    api.users.list({ page: 1, page_size: 100 }).then(r => setUsers(r.data.items)).catch(() => {})
  }, [])

  const fetchExpenses = useCallback(() => {
    setLoading(true)
    const params = { page, page_size: PAGE_SIZE, ...filters }
    Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
    api.expenses.listAdmin(params)
      .then(r => { setExpenses(r.data.items); setTotal(r.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [page, filters])

  useEffect(() => { fetchExpenses() }, [fetchExpenses])

  const catName  = (id) => categories.find(c => c.id === id)?.name || '—'
  const userName = (id) => users.find(u => u.id === id)?.name || `#${id}`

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">All Expenses</h1>
          <p className="text-sm text-gray-500">{total} records across all members</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => handleExport('csv')} className="btn-secondary text-xs py-1.5">↓ CSV</button>
          <button onClick={() => handleExport('pdf')} className="btn-secondary text-xs py-1.5">↓ PDF</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <input className="input text-sm py-1.5 col-span-2" placeholder="Search description…" value={filters.search}
          onChange={e => { setFilters(f => ({ ...f, search: e.target.value })); setPage(1) }} />
        <select className="input text-sm py-1.5" value={filters.filter_user_id}
          onChange={e => { setFilters(f => ({ ...f, filter_user_id: e.target.value })); setPage(1) }}>
          <option value="">All members</option>
          {users.filter(u => u.role !== 'ADMIN').map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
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
        <select className="input text-sm py-1.5" value={filters.sort_order}
          onChange={e => setFilters(f => ({ ...f, sort_order: e.target.value }))}>
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        {loading ? <PageLoader /> : expenses.length === 0 ? (
          <EmptyState title="No expenses found" description="No expenses match the current filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Member</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Description</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Category</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {expenses.map(exp => (
                  <tr key={exp.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{shortDate(exp.expense_date)}</td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-gray-800">{userName(exp.user_id)}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-700 max-w-xs truncate">{exp.description}</td>
                    <td className="px-4 py-3">
                      <span className="badge bg-primary-50 text-primary-700">{catName(exp.category_id)}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{currency(exp.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={setPage} />
    </div>
  )
}
