import { Pagination } from '@hamur/ui-solid/pagination'
import { play } from './_play'

const href = (page: number) => `?page=${page}`

export default function PaginationExample() {
  return (
    <Pagination.Root
      class="pagination"
      totalPages={10}
      defaultValue={4}
      getPageHref={href}
      {...play('Root', {
        // A router takes the link here; the example stays on its page.
        onValueChange: (_page: number, details: { event: Event }) => details.event.preventDefault(),
      })}
    >
      <ul class="pagination-list">
        <li>
          <Pagination.Previous class="pagination-control" {...play('Previous')}>
            Previous
          </Pagination.Previous>
        </li>
        <Pagination.Collection {...play('Collection')}>
          {(entry) => (
            <li>
              {entry.type === 'page' ? (
                <Pagination.Item value={entry.value} class="pagination-item" {...play('Item')}>
                  {entry.value}
                </Pagination.Item>
              ) : (
                <Pagination.Ellipsis class="pagination-ellipsis" {...play('Ellipsis')} />
              )}
            </li>
          )}
        </Pagination.Collection>
        <li>
          <Pagination.Next class="pagination-control" {...play('Next')}>
            Next
          </Pagination.Next>
        </li>
      </ul>
    </Pagination.Root>
  )
}
