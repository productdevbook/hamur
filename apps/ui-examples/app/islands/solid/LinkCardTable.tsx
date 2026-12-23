import { createSignal, For } from 'solid-js'
import { LinkCard } from '@hamur/ui-solid/link-card'
import { play } from './_play'

const INVOICES = [
  { id: 'inv-1041', number: 'INV-1041', customer: 'Nordlicht Studio', amount: '€1,240.00' },
  { id: 'inv-1042', number: 'INV-1042', customer: 'Harbor Bakery', amount: '€385.50' },
  { id: 'inv-1043', number: 'INV-1043', customer: 'Atlas Cycles', amount: '€2,910.00' },
]

const row = (props: Record<string, unknown>) => <tr {...props} />

export default function LinkCardTableExample() {
  const [reminded, setReminded] = createSignal<string[]>([])
  const toggle = (id: string) =>
    setReminded((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))
  return (
    <table class="link-card-table">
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
        <For each={INVOICES}>
          {(invoice) => (
            <LinkCard.Root class="link-card-row" render={row} {...play('Root')}>
              <th scope="row">
                <LinkCard.Link class="link-card-link" href={`#${invoice.id}`} {...play('Link')}>
                  {invoice.number}
                </LinkCard.Link>
              </th>
              <td>{invoice.customer}</td>
              <td class="link-card-number">{invoice.amount}</td>
              <td>
                <button
                  type="button"
                  class="button"
                  aria-label={`Remind ${invoice.customer}`}
                  aria-pressed={reminded().includes(invoice.id) ? 'true' : 'false'}
                  onClick={() => toggle(invoice.id)}
                >
                  Remind
                </button>
              </td>
            </LinkCard.Root>
          )}
        </For>
      </tbody>
    </table>
  )
}
