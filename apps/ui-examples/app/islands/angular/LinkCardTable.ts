import { Component, signal } from '@angular/core'
import { LinkCard } from '@hamur/ui-angular/link-card'

@Component({
  selector: 'link-card-table-example',
  imports: [LinkCard],
  template: `
    <table class="link-card-table">
      <caption>
        Open invoices
      </caption>
      <thead>
        <tr>
          <th scope="col">Invoice</th>
          <th scope="col">Customer</th>
          <th scope="col">Amount</th>
          <th scope="col">Reminder</th>
        </tr>
      </thead>
      <tbody>
        @for (invoice of invoices; track invoice.id) {
          <tr hamurLinkCardRoot class="link-card-row">
            <th scope="row">
              <a hamurLinkCardLink class="link-card-link" [href]="'#' + invoice.id">{{
                invoice.number
              }}</a>
            </th>
            <td>{{ invoice.customer }}</td>
            <td class="link-card-number">{{ invoice.amount }}</td>
            <td>
              <button
                type="button"
                class="button"
                [attr.aria-label]="'Remind ' + invoice.customer"
                [attr.aria-pressed]="reminded().includes(invoice.id)"
                (click)="toggle(invoice.id)"
              >
                Remind
              </button>
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export default class Example {
  invoices = [
    { id: 'inv-1041', number: 'INV-1041', customer: 'Nordlicht Studio', amount: '€1,240.00' },
    { id: 'inv-1042', number: 'INV-1042', customer: 'Harbor Bakery', amount: '€385.50' },
    { id: 'inv-1043', number: 'INV-1043', customer: 'Atlas Cycles', amount: '€2,910.00' },
  ]
  reminded = signal<string[]>([])
  toggle(id: string) {
    this.reminded.update((ids) =>
      ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
    )
  }
}
