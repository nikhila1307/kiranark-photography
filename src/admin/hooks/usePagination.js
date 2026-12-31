import { useMemo, useState } from 'react'

export const PAGE_SIZE = 15

export default function usePagination(items = [], resetKey = '') {
  const [page, setPage] = useState(1)
  const [activeKey, setActiveKey] = useState(resetKey)
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE) || 1)

  if (resetKey !== activeKey) {
    setActiveKey(resetKey)
    setPage(1)
  }

  const currentPage = resetKey !== activeKey
    ? 1
    : Math.min(Math.max(page, 1), totalPages)

  const pageItems = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE
    return items.slice(startIndex, startIndex + PAGE_SIZE)
  }, [items, currentPage])

  const start = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const end = Math.min(currentPage * PAGE_SIZE, total)

  return {
    page: currentPage,
    setPage,
    pageItems,
    total,
    totalPages,
    start,
    end,
    pageSize: PAGE_SIZE,
  }
}
