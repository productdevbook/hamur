import { createSignal } from 'solid-js'
import { Pagination } from '@hamur/ui-solid/pagination'

export default function PaginationButtonsExample() {
  const [page, setPage] = createSignal(10)
  const [reason, setReason] = createSignal('none')
  return (
    <div class="stack">
      <Pagination.Root
        class="pagination"
        totalPages={20}
        value={page()}
        onValueChange={(next, details) => {
          setPage(next)
          setReason(details.reason)
        }}
      >
        <ul class="pagination-list">
          <li>
            <Pagination.First class="pagination-control">«</Pagination.First>
          </li>
          <li>
            <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
          </li>
          <Pagination.Collection>
            {(entry) => (
              <li>
                {entry.type === 'page' ? (
                  <Pagination.Item value={entry.value} class="pagination-item">
                    {entry.value}
                  </Pagination.Item>
                ) : (
                  <Pagination.Ellipsis class="pagination-ellipsis" />
                )}
              </li>
            )}
          </Pagination.Collection>
          <li>
            <Pagination.Next class="pagination-control">›</Pagination.Next>
          </li>
          <li>
            <Pagination.Last class="pagination-control">»</Pagination.Last>
          </li>
        </ul>
      </Pagination.Root>
      <p class="muted">
        Page: {page()}. Last reason: {reason()}
      </p>
    </div>
  )
}
