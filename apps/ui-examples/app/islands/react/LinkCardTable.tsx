import { useState } from 'react'
import { LinkCard } from '@hamur/ui-react/link-card'
import { play } from './_play'

const INVOICES = [
  { id: 'inv-1041', number: 'INV-1041', customer: 'Nordlicht Studio', amount: '€1,240.00' },
  { id: 'inv-1042', number: 'INV-1042', customer: 'Harbor Bakery', amount: '€385.50' },
  { id: 'inv-1043', number: 'INV-1043', customer: 'Atlas Cycles', amount: '€2,910.00' },
]

export default function LinkCardTableExample() {
  const [reminded, setReminded] = useState<string[]>([])
  return (
    <table className="link-card-table">
      <caption>Open invoices</caption>
      <thead>
        <tr>
          <th scope="col">Invoice</th>
          <th scope="col">Customer</th>
          <th scope="col">Amount</th>
          <th scope="col">Reminder</th>
        </tr>
      </thead>
      <tbody>
        {INVOICES.map((invoice) => (
          <LinkCard.Root
            key={invoice.id}
            className="link-card-row"
            render={<tr />}
            {...play('Root')}
          >
            <th scope="row">
              <LinkCard.Link className="link-card-link" href={`#${invoice.id}`} {...play('Link')}>
                {invoice.number}
              </LinkCard.Link>
            </th>
            <td>{invoice.customer}</td>
            <td className="link-card-number">{invoice.amount}</td>
            <td>
              <button
                type="button"
                className="button"
                aria-label={`Remind ${invoice.customer}`}
                aria-pressed={reminded.includes(invoice.id)}
                onClick={() =>
                  setReminded((ids) =>
                    ids.includes(invoice.id)
                      ? ids.filter((id) => id !== invoice.id)
                      : [...ids, invoice.id],
                  )
                }
              >
                Remind
              </button>
            </td>
          </LinkCard.Root>
        ))}
      </tbody>
    </table>
  )
}
