import { createSignal } from 'solid-js'
import { Pagination } from '@hamur/ui-solid/pagination'

// A cursor-paged feed: the server says whether more pages follow, never how many there are.
const LOADED_PAGES = 4

export default function PaginationUnknownTotalExample() {
  const [page, setPage] = createSignal(1)
  return (
    <div class="stack">
      <Pagination.Root
        class="pagination"
        value={page()}
        onValueChange={(next) => setPage(next)}
        hasNextPage={page() < LOADED_PAGES}
      >
        <ul class="pagination-list">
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
        </ul>
        <Pagination.Value class="pagination-value" />
      </Pagination.Root>
      <p class="muted">{page() < LOADED_PAGES ? 'More results follow.' : 'No more results.'}</p>
    </div>
  )
}
