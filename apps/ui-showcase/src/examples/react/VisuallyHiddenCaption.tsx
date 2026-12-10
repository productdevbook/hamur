import { VisuallyHidden } from '@hamur/ui-react/visually-hidden'
import { play } from '../play'

const invoices = [
  { id: 'INV-1042', client: 'Northwind', amount: '$1,200.00' },
  { id: 'INV-1041', client: 'Contoso', amount: '$860.00' },
  { id: 'INV-1040', client: 'Fabrikam', amount: '$2,430.00' },
]

export default function VisuallyHiddenCaptionExample() {
  return (
    <div className="stack vh-frame">
      <table className="vh-table">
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
          {invoices.map((invoice) => (
            <tr key={invoice.id}>
              <td>{invoice.id}</td>
              <td>{invoice.client}</td>
              <td>{invoice.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
