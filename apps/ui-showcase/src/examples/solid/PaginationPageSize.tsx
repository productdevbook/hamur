import { createSignal } from 'solid-js'
import { Pagination } from '@hamur/ui-solid/pagination'

const labels = { pageSize: 'Rows per page' }

export default function PaginationPageSizeExample() {
  const [page, setPage] = createSignal(5)
  const [pageSize, setPageSize] = createSignal(10)
  const [reason, setReason] = createSignal('none')
  return (
    <div class="stack">
      <Pagination.Root
        class="pagination pagination-compact"
        itemCount={95}
        value={page()}
        onValueChange={(next, details) => {
          setPage(next)
          setReason(details.reason)
        }}
        pageSize={pageSize()}
        onPageSizeChange={(size) => setPageSize(size)}
        labels={labels}
      >
        <label class="pagination-page-size-label">
          Rows per page
          <Pagination.PageSize class="pagination-page-size" options={[10, 20, 50]} />
        </label>
        <Pagination.Value class="pagination-value">
          {(values) => (
            <>
              Showing {values.start}–{values.end} of {values.itemCount}
            </>
          )}
        </Pagination.Value>
        <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
        <Pagination.Next class="pagination-control">›</Pagination.Next>
        <Pagination.Status />
      </Pagination.Root>
      <p class="muted">
        Page: {page()}. Page size: {pageSize()}. Last reason: {reason()}
      </p>
    </div>
  )
}
