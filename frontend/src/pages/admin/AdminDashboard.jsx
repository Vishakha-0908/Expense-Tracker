import { useEffect, useState } from 'react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from '../../api/client'
import StatCard from '../../components/ui/StatCard'
import { PageLoader } from '../../components/ui/Spinner'
import {
  Bar3D, PIE_DEFS, CHART_COLORS, PieActiveShape, TOOLTIP_STYLE,
} from '../../components/charts/Chart3D'
import { useTheme } from '../../context/ThemeContext'
import { currency, currentMonthYear, monthLabel } from '../../utils/format'

const barShape = (props) => <Bar3D {...props} />

export default function AdminDashboard() {
  const { month, year } = currentMonthYear()
  const [sel, setSel]         = useState({ month, year })
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [activePie, setActivePie] = useState(null)
  const { dark } = useTheme()

  useEffect(() => {
    setLoading(true)
    api.dashboard.admin({ month: sel.month, year: sel.year })
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [sel.month, sel.year])

  const heading  = dark ? 'text-gray-100' : 'text-gray-900'
  const subtext  = dark ? 'text-gray-400' : 'text-gray-500'
  const cardHead = dark ? 'text-gray-300' : 'text-gray-700'
  const empty    = dark ? 'text-gray-500' : 'text-gray-400'

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-xl font-bold ${heading}`}>Household Dashboard</h1>
          <p className={`text-sm ${subtext}`}>Full family spending overview</p>
        </div>
        <MonthPicker value={sel} onChange={setSel} dark={dark} />
      </div>

      {loading ? <PageLoader /> : !data ? null : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total Household Spend" value={currency(data.total_household_spend)} sub={monthLabel(sel.year, sel.month)} color="primary"
              icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>} />
            <StatCard label="Active Members" value={data.by_member.length} sub="spent this month" color="green"
              icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/></svg>} />
            <StatCard label="Categories Used" value={data.by_category.length} sub="this month" color="amber"
              icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"/></svg>} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3-D Pie: Spend by Category */}
            <div className="card p-5">
              <h2 className={`text-sm font-semibold mb-3 ${cardHead}`}>Spend by Category</h2>
              {data.by_category.length === 0
                ? <p className={`text-sm text-center py-10 ${empty}`}>No expenses this month</p>
                : (
                  <div style={{ filter: 'drop-shadow(0 5px 14px rgba(0,0,0,0.16))' }}>
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        {PIE_DEFS}
                        <Pie
                          data={data.by_category}
                          dataKey="total"
                          nameKey="category_name"
                          cx="50%" cy="44%"
                          outerRadius={78}
                          innerRadius={28}
                          paddingAngle={3}
                          strokeWidth={0}
                          activeIndex={activePie}
                          activeShape={PieActiveShape}
                          onMouseEnter={(_, i) => setActivePie(i)}
                          onMouseLeave={() => setActivePie(null)}
                        >
                          {data.by_category.map((_, i) => (
                            <Cell key={i} fill={`url(#pieGrad${i % CHART_COLORS.length})`} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v, name) => [currency(v), name]} contentStyle={TOOLTIP_STYLE} />
                        <Legend iconType="circle" iconSize={9}
                          formatter={value => <span style={{ fontSize: 12, color: dark ? '#d1d5db' : '#4b5563' }}>{value}</span>} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )
              }
            </div>

            {/* 3-D Bar: Spend by Member (horizontal) */}
            <div className="card p-5">
              <h2 className={`text-sm font-semibold mb-3 ${cardHead}`}>Spend by Member</h2>
              {data.by_member.length === 0
                ? <p className={`text-sm text-center py-10 ${empty}`}>No expenses this month</p>
                : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={data.by_member} layout="vertical" margin={{ left: 10, right: 24, top: 10, bottom: 0 }} barCategoryGap="28%">
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} tickFormatter={v => `₹${v}`} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="user_name" tick={{ fontSize: 12, fill: 'var(--chart-tick)' }} width={90} axisLine={false} tickLine={false} />
                      <Tooltip formatter={v => currency(v)} contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="total" shape={barShape} isAnimationActive>
                        {data.by_member.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )
              }
            </div>
          </div>

          {/* 3-D Bar: 12-Month Household Trend */}
          <div className="card p-5">
            <h2 className={`text-sm font-semibold mb-3 ${cardHead}`}>12-Month Household Trend</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data.monthly_trend} margin={{ left: 0, right: 14, top: 16, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="month" tickFormatter={(_, i) => monthLabel(data.monthly_trend[i]?.year, data.monthly_trend[i]?.month)} tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} tickFormatter={v => `₹${v}`} width={60} axisLine={false} tickLine={false} />
                <Tooltip formatter={v => currency(v)} labelFormatter={(_, p) => p[0] ? monthLabel(p[0].payload.year, p[0].payload.month) : ''} contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="total" shape={barShape} isAnimationActive>
                  {data.monthly_trend.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  )
}

function MonthPicker({ value, onChange, dark }) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const years  = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i)
  const cls = `input py-1.5 text-sm ${dark ? 'bg-gray-700 border-gray-600 text-gray-100' : ''}`
  return (
    <div className="flex items-center gap-2">
      <select value={value.month} onChange={e => onChange({ ...value, month: +e.target.value })} className={`${cls} w-28`}>
        {months.map((m, i) => <option key={i} value={i+1}>{m}</option>)}
      </select>
      <select value={value.year} onChange={e => onChange({ ...value, year: +e.target.value })} className={`${cls} w-24`}>
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  )
}
