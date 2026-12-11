import { Component } from '@angular/core'
import { VisuallyHidden } from '@hamur/ui-angular/visually-hidden'

@Component({
  selector: 'visually-hidden-caption-example',
  imports: [VisuallyHidden],
  template: `
    <div class="stack vh-frame">
      <table class="vh-table">
        <caption>
          <span hamurVisuallyHidden>Invoices, newest first</span>
        </caption>
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Client</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          @for (invoice of invoices; track invoice.id) {
            <tr>
              <td>{{ invoice.id }}</td>
              <td>{{ invoice.client }}</td>
              <td>{{ invoice.amount }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export default class Example {
  invoices = [
    { id: 'INV-1042', client: 'Northwind', amount: '$1,200.00' },
    { id: 'INV-1041', client: 'Contoso', amount: '$860.00' },
    { id: 'INV-1040', client: 'Fabrikam', amount: '$2,430.00' },
  ]
}
