import * as React from 'react'
import { Pagination } from '@hamur/ui-react/pagination'

export default function PaginationButtonsExample() {
  const [page, setPage] = React.useState(10)
  const [reason, setReason] = React.useState('none')
  return (
    <div className="stack">
      <Pagination.Root
        className="pagination"
        totalPages={20}
        value={page}
        onValueChange={(next, details) => {
          setPage(next)
          setReason(details.reason)
        }}
      >
        <ul className="pagination-list">
          <li>
            <Pagination.First className="pagination-control">«</Pagination.First>
          </li>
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
          <li>
            <Pagination.Last className="pagination-control">»</Pagination.Last>
          </li>
        </ul>
      </Pagination.Root>
      <p className="muted">
        Page: {page}. Last reason: {reason}
      </p>
    </div>
  )
}
