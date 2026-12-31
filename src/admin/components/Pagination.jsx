export default function Pagination({
  page,
  totalPages,
  total,
  start,
  end,
  onPageChange,
  label = 'records',
  className = '',
}) {
  if (!total) return null

  return (
    <div
      className={`flex flex-col gap-3 border-t border-[#EAE7E0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <p className="text-xs text-[#88867E]">
        Showing {start}–{end} of {total} {label}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="border border-[#DED9CF] px-3 py-1.5 text-xs text-[#171A18] transition hover:bg-[#F3F0E8] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>

        <span className="min-w-[88px] text-center text-xs text-[#77766F]">
          Page {page} of {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="border border-[#DED9CF] px-3 py-1.5 text-xs text-[#171A18] transition hover:bg-[#F3F0E8] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  )
}
