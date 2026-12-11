import { Component } from '@angular/core'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@hamur/ui/angular/table/table'

const invoices = [
  {
    invoice: 'INV001',
    paymentStatus: 'Paid',
    totalAmount: '$250.00',
    paymentMethod: 'Credit Card',
  },
  { invoice: 'INV002', paymentStatus: 'Pending', totalAmount: '$150.00', paymentMethod: 'PayPal' },
  {
    invoice: 'INV003',
    paymentStatus: 'Unpaid',
    totalAmount: '$350.00',
    paymentMethod: 'Bank Transfer',
  },
  {
    invoice: 'INV004',
    paymentStatus: 'Paid',
    totalAmount: '$450.00',
    paymentMethod: 'Credit Card',
  },
  { invoice: 'INV005', paymentStatus: 'Paid', totalAmount: '$550.00', paymentMethod: 'PayPal' },
  {
    invoice: 'INV006',
    paymentStatus: 'Pending',
    totalAmount: '$200.00',
    paymentMethod: 'Bank Transfer',
  },
  {
    invoice: 'INV007',
    paymentStatus: 'Unpaid',
    totalAmount: '$300.00',
    paymentMethod: 'Credit Card',
  },
]

@Component({
  selector: 'ui-table-demo',
  imports: [
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
  ],
  template: `
    <div uiTable>
      <caption uiTableCaption>
        A list of your recent invoices.
      </caption>
      <thead uiTableHeader>
        <tr uiTableRow>
          <th uiTableHead class="w-[100px]">Invoice</th>
          <th uiTableHead>Status</th>
          <th uiTableHead>Method</th>
          <th uiTableHead class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody uiTableBody>
        @for (invoice of invoices; track invoice.invoice) {
          <tr uiTableRow>
            <td uiTableCell class="font-medium">{{ invoice.invoice }}</td>
            <td uiTableCell>{{ invoice.paymentStatus }}</td>
            <td uiTableCell>{{ invoice.paymentMethod }}</td>
            <td uiTableCell class="text-right">{{ invoice.totalAmount }}</td>
          </tr>
        }
      </tbody>
      <tfoot uiTableFooter>
        <tr uiTableRow>
          <td uiTableCell colspan="3">Total</td>
          <td uiTableCell class="text-right">$2,500.00</td>
        </tr>
      </tfoot>
    </div>
  `,
})
export default class Example {
  readonly invoices = invoices
}
