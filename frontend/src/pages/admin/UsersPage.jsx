import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { PageLoader } from '../../components/ui/Spinner'
import { useToast } from '../../context/ToastContext'
import { shortDate } from '../../utils/format'

export default function UsersPage() {
  const { toast } = useToast()
  const [users, setUsers]   = useState([])
  const [total, setTotal]   = useState(0)
  const [page, setPage]     = useState(1)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(null)
  const PAGE_SIZE = 15

  const fetch = () => {
    setLoading(true)
    api.users.list({ page, page_size: PAGE_SIZE })
      .then(r => { setUsers(r.data.items); setTotal(r.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(fetch, [page])

  const toggle = async (user) => {
    setActing(user.id)
    try {
      if (user.is_active) await api.users.deactivate(user.id)
      else await api.users.activate(user.id)
      toast({ type: 'success', message: `${user.is_active ? 'Deactivated' : 'Activated'} ${user.name}` })
      fetch()
    } catch (err) {
      toast({ type: 'error', message: err.message })
    } finally {
      setActing(null)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Members</h1>
        <p className="text-sm text-gray-500">{total} registered accounts</p>
      </div>

      <div className="card overflow-hidden">
        {loading ? <PageLoader /> : users.length === 0 ? (
          <EmptyState title="No members yet" description="Members will appear here after they register." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Joined</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-primary-700 text-xs font-semibold">{u.name.charAt(0).toUpperCase()}</span>
                        </div>
                        <span className="font-medium text-gray-900">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className={u.role === 'ADMIN' ? 'badge-admin' : 'badge-member'}>{u.role}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={u.is_active ? 'badge-active' : 'badge-inactive'}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{shortDate(u.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'ADMIN' && (
                        <button
                          onClick={() => toggle(u)}
                          disabled={acting === u.id}
                          className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                            u.is_active
                              ? 'text-red-600 bg-red-50 hover:bg-red-100'
                              : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'
                          } disabled:opacity-50`}
                        >
                          {acting === u.id ? '…' : u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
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
