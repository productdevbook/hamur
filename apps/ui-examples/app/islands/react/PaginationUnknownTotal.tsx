import * as React from 'react'
import { Pagination } from '@hamur/ui-react/pagination'

// A cursor-paged feed: the server says whether more pages follow, never how many there are.
const LOADED_PAGES = 4

export default function PaginationUnknownTotalExample() {
  const [page, setPage] = React.useState(1)
  return (
    <div className="stack">
      <Pagination.Root
        className="pagination"
        value={page}
        onValueChange={setPage}
        hasNextPage={page < LOADED_PAGES}
      >
        <ul className="pagination-list">
          <li>
            <Pagination.Previous className="pagination-control">‹</Pagination.Previous>
          </li>
          <Pagination.Collection>
            {(entry) => (
              <li>
                {entry.type === 'page' ? (
                  <Pagination.Item value={entry.value} className="pagination-item">
                    {entry.value}
                  </Pagination.Item>
                ) : (
                  <Pagination.Ellipsis className="pagination-ellipsis" />
                )}
              </li>
            )}
          </Pagination.Collection>
          <li>
            <Pagination.Next className="pagination-control">›</Pagination.Next>
          </li>
        </ul>
        <Pagination.Value className="pagination-value" />
      </Pagination.Root>
      <p className="muted">{page < LOADED_PAGES ? 'More results follow.' : 'No more results.'}</p>
    </div>
  )
}
