import { Pagination } from '@hamur/ui-react/pagination'

export default function PaginationRovingExample() {
  return (
    <div className="stack">
      <Pagination.Root className="pagination" totalPages={10} defaultValue={5} focusMode="roving">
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
      </Pagination.Root>
      <p className="muted">
        One Tab stop for the pages. The arrow keys, Home and End move between them; Enter or Space
        opens the focused page.
      </p>
    </div>
  )
}
