export default function PublicPagination({
  page,
  totalPages,
  total,
  start,
  end,
  onPageChange,
  label = 'records',
  loading = false,
}) {
  if (!total) return null

  return (
    <div className="vk-pagination">
      <p>
        Showing {start}–{end} of {total} {label}
      </p>

      <div>
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={loading || page <= 1}
        >
          Previous
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={loading || page >= totalPages}
        >
          Next
        </button>
      </div>
    </div>
  )
}
