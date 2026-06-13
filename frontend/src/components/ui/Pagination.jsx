export default function Pagination({ page, totalPages, onPageChange }) {
  if (totalPages <= 1) return null

  const pages = []
  const delta = 1
  for (let i = Math.max(1, page - delta); i <= Math.min(totalPages, page + delta); i++) {
    pages.push(i)
  }

  return (
    <div className="flex items-center justify-center gap-1 mt-4">
      <button
        disabled={page === 1}
        onClick={() => onPageChange(page - 1)}
        className="btn-ghost px-2 py-1.5 disabled:opacity-40"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      {pages[0] > 1 && (
        <>
          <PageBtn p={1} current={page} onClick={onPageChange} />
          {pages[0] > 2 && <span className="px-2 text-gray-400 text-sm">…</span>}
        </>
      )}

      {pages.map((p) => <PageBtn key={p} p={p} current={page} onClick={onPageChange} />)}

      {pages[pages.length - 1] < totalPages && (
        <>
          {pages[pages.length - 1] < totalPages - 1 && <span className="px-2 text-gray-400 text-sm">…</span>}
          <PageBtn p={totalPages} current={page} onClick={onPageChange} />
        </>
      )}

      <button
        disabled={page === totalPages}
        onClick={() => onPageChange(page + 1)}
        className="btn-ghost px-2 py-1.5 disabled:opacity-40"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  )
}

function PageBtn({ p, current, onClick }) {
  return (
    <button
      onClick={() => onClick(p)}
      className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
        p === current
          ? 'bg-primary-600 text-white'
          : 'text-gray-600 hover:bg-gray-100'
      }`}
    >
      {p}
    </button>
  )
}
