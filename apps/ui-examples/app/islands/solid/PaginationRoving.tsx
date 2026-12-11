import { Pagination } from '@hamur/ui-solid/pagination'

export default function PaginationRovingExample() {
  return (
    <div class="stack">
      <Pagination.Root class="pagination" totalPages={10} defaultValue={5} focusMode="roving">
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
      </Pagination.Root>
      <p class="muted">
        One Tab stop for the pages. The arrow keys, Home and End move between them; Enter or Space
        opens the focused page.
      </p>
    </div>
  )
}
