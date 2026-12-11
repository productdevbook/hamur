import { For } from 'solid-js'
import { VisuallyHidden } from '@hamur/ui-solid/visually-hidden'
import { play } from './_play'

const invoices = [
  { id: 'INV-1042', client: 'Northwind', amount: '$1,200.00' },
  { id: 'INV-1041', client: 'Contoso', amount: '$860.00' },
  { id: 'INV-1040', client: 'Fabrikam', amount: '$2,430.00' },
]

export default function VisuallyHiddenCaptionExample() {
  return (
    <div class="stack vh-frame">
      <table class="vh-table">
        <caption>
          <VisuallyHidden {...play('VisuallyHidden')}>Invoices, newest first</VisuallyHidden>
        </caption>
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Client</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          <For each={invoices}>
            {(invoice) => (
              <tr>
                <td>{invoice.id}</td>
                <td>{invoice.client}</td>
                <td>{invoice.amount}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  )
}
