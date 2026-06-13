export default function StatCard({ label, value, sub, icon, color = 'primary', trend }) {
  const gradients = {
    primary: 'from-primary-500 to-primary-700',
    green:   'from-emerald-500 to-emerald-700',
    amber:   'from-amber-500 to-amber-700',
    rose:    'from-rose-500 to-rose-700',
  }
  return (
    <div className="card p-5 flex items-start gap-4">
      {icon && (
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradients[color]} flex items-center justify-center flex-shrink-0`}>
          <span className="text-white">{icon}</span>
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide" style={{ color: 'var(--stat-label, #6b7280)' }}>{label}</p>
        <p className="text-2xl font-bold mt-0.5 truncate" style={{ color: 'var(--stat-value, #111827)' }}>{value}</p>
        {sub && <p className="text-xs mt-0.5" style={{ color: 'var(--stat-label, #6b7280)' }}>{sub}</p>}
      </div>
      {trend !== undefined && (
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
          trend >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
        }`}>
          {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
        </span>
      )}
    </div>
  )
}
