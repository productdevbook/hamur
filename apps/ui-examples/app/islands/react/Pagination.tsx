import { Pagination } from '@hamur/ui-react/pagination'
import { play } from './_play'

const href = (page: number) => `?page=${page}`

export default function PaginationExample() {
  return (
    <Pagination.Root
      className="pagination"
      totalPages={10}
      defaultValue={4}
      getPageHref={href}
      {...play('Root', {
        // A router takes the link here; the example stays on its page.
        onValueChange: (_page: number, details: Pagination.Root.ChangeEventDetails) =>
          details.event.preventDefault(),
      })}
    >
      <ul className="pagination-list">
        <li>
          <Pagination.Previous className="pagination-control" {...play('Previous')}>
            Previous
          </Pagination.Previous>
        </li>
        <Pagination.Collection {...play('Collection')}>
          {(entry) => (
            <li>
              {entry.type === 'page' ? (
                <Pagination.Item value={entry.value} className="pagination-item" {...play('Item')}>
                  {entry.value}
                </Pagination.Item>
              ) : (
                <Pagination.Ellipsis className="pagination-ellipsis" {...play('Ellipsis')} />
              )}
            </li>
          )}
        </Pagination.Collection>
        <li>
          <Pagination.Next className="pagination-control" {...play('Next')}>
            Next
          </Pagination.Next>
        </li>
      </ul>
    </Pagination.Root>
  )
}
