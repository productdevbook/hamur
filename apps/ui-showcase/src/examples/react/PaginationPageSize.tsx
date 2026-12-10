import * as React from 'react'
import { Pagination } from '@hamur/ui-react/pagination'

export default function PaginationPageSizeExample() {
  const [page, setPage] = React.useState(5)
  const [pageSize, setPageSize] = React.useState(10)
  const [reason, setReason] = React.useState('none')
  return (
    <div className="stack">
      <Pagination.Root
        className="pagination pagination-compact"
        itemCount={95}
        value={page}
        onValueChange={(next, details) => {
          setPage(next)
          setReason(details.reason)
        }}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        labels={{ pageSize: 'Rows per page' }}
      >
        <label className="pagination-page-size-label">
          Rows per page
          <Pagination.PageSize className="pagination-page-size" options={[10, 20, 50]} />
        </label>
        <Pagination.Value className="pagination-value">
          {({ start, end, itemCount }) => `Showing ${start}–${end} of ${itemCount}`}
        </Pagination.Value>
        <Pagination.Previous className="pagination-control">‹</Pagination.Previous>
        <Pagination.Next className="pagination-control">›</Pagination.Next>
        <Pagination.Status />
      </Pagination.Root>
      <p className="muted">
        Page: {page}. Page size: {pageSize}. Last reason: {reason}
      </p>
    </div>
  )
}
