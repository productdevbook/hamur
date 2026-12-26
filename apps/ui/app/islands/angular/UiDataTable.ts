import { Component, computed, signal } from '@angular/core'
import { DataTableParts } from '@hamur/ui/angular/data-table/data-table'
import { Input } from '@hamur/ui/angular/input/input'

interface Payment {
  id: string
  amount: number
  status: 'pending' | 'processing' | 'success' | 'failed'
  email: string
}

type Sort = { column: string; direction: 'ascending' | 'descending' } | null

const payments: Payment[] = [
  { id: 'm5gr84i9', amount: 316, status: 'success', email: 'ken99@example.com' },
  { id: '3u1reuv4', amount: 242, status: 'success', email: 'Abe45@example.com' },
  { id: 'derv1ws0', amount: 837, status: 'processing', email: 'Monserrat44@example.com' },
  { id: '5kma53ae', amount: 874, status: 'success', email: 'Silas22@example.com' },
  { id: 'bhqecj4p', amount: 721, status: 'failed', email: 'carmella@example.com' },
  { id: 'q8n2w1lx', amount: 129, status: 'pending', email: 'jordan.lee@example.com' },
  { id: 'v3k9p0za', amount: 455, status: 'success', email: 'mira@example.com' },
  { id: 't6y4r2sd', amount: 980, status: 'processing', email: 'oscar.b@example.com' },
  { id: 'h1j7f5gc', amount: 64, status: 'failed', email: 'nina_k@example.com' },
  { id: 'c2x8m6nb', amount: 512, status: 'success', email: 'theo@example.com' },
  { id: 'e9u3i7op', amount: 333, status: 'pending', email: 'liv.w@example.com' },
  { id: 'r5t1y9ui', amount: 701, status: 'success', email: 'sam.r@example.com' },
]

const columns = [
  { value: 'status', label: 'Status' },
  { value: 'email', label: 'Email' },
  { value: 'amount', label: 'Amount' },
]

@Component({
  selector: 'ui-data-table-demo',
  imports: [Input, ...DataTableParts],
  template: `
    <div class="flex w-full max-w-3xl flex-col gap-4">
      <div class="flex items-center gap-2">
        <input
          uiInput
          placeholder="Filter emails..."
          aria-label="Filter emails"
          class="max-w-sm"
          [value]="query()"
          (input)="filter($event)"
        />
        <div
          uiDataTableViewOptions
          [columns]="columns"
          [visible]="visible()"
          (visibleChange)="visible.set($event)"
        ></div>
      </div>
      <div uiDataTableContainer>
        <table
          uiDataTable
          selectable
          multiple
          [value]="selected()"
          [sort]="sort()"
          (valueChange)="selected.set($event.value)"
          (sortChange)="sort.set($event.value)"
        >
          <caption uiDataTableCaption class="sr-only">
            Payments
          </caption>
          <thead uiDataTableHeader>
            <tr uiDataTableRow>
              <th uiDataTableColumnHeader class="w-8">
                <button uiDataTableSelectAllCheckbox></button>
              </th>
              @if (shown('status')) {
                <th uiDataTableColumnHeader>Status</th>
              }
              @if (shown('email')) {
                <th uiDataTableColumnHeader column="email">
                  <button uiDataTableSortTrigger>Email</button>
                </th>
              }
              @if (shown('amount')) {
                <th uiDataTableColumnHeader column="amount" class="text-right">
                  <button uiDataTableSortTrigger class="-me-3 ms-auto">Amount</button>
                </th>
              }
            </tr>
          </thead>
          <tbody uiDataTableBody>
            @for (payment of rows(); track payment.id) {
              <tr uiDataTableRow [value]="payment.id">
                <td uiDataTableCell><button uiDataTableRowCheckbox></button></td>
                @if (shown('status')) {
                  <td uiDataTableCell class="capitalize">{{ payment.status }}</td>
                }
                @if (shown('email')) {
                  <th uiDataTableRowHeader>{{ payment.email }}</th>
                }
                @if (shown('amount')) {
                  <td uiDataTableCell class="text-right font-medium">
                    {{ currency.format(payment.amount) }}
                  </td>
                }
              </tr>
            }
            <tr uiDataTableEmpty [colSpan]="visible().length + 1">
              No results.
            </tr>
          </tbody>
        </table>
      </div>
      <nav
        uiDataTablePagination
        [itemCount]="filtered().length"
        [pageSize]="pageSize()"
        [pageSizeOptions]="[5, 10]"
        [value]="page()"
        (valueChange)="page.set($event.value)"
        (pageSizeChange)="changePageSize($event.pageSize)"
      >
        <span selection>{{ selected().length }} of {{ filtered().length }} row(s) selected.</span>
      </nav>
    </div>
  `,
})
export default class Example {
  protected readonly columns = columns
  protected readonly currency = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  })
  protected readonly query = signal('')
  protected readonly sort = signal<Sort>(null)
  protected readonly visible = signal(['status', 'email', 'amount'])
  protected readonly selected = signal<string[]>([])
  protected readonly page = signal(1)
  protected readonly pageSize = signal(5)

  protected readonly filtered = computed(() => {
    const matching = payments.filter((payment) =>
      payment.email.toLowerCase().includes(this.query().toLowerCase()),
    )
    const current = this.sort()
    if (!current) {
      return matching
    }
    const key = current.column as 'status' | 'email' | 'amount'
    const order = current.direction === 'ascending' ? 1 : -1
    return [...matching].sort((a, b) =>
      key === 'amount' ? (a.amount - b.amount) * order : a[key].localeCompare(b[key]) * order,
    )
  })
  protected readonly rows = computed(() =>
    this.filtered().slice((this.page() - 1) * this.pageSize(), this.page() * this.pageSize()),
  )

  protected shown(column: string) {
    return this.visible().includes(column)
  }

  protected filter(event: Event) {
    this.query.set((event.target as HTMLInputElement).value)
    this.page.set(1)
  }

  protected changePageSize(size: number) {
    this.pageSize.set(size)
    this.page.set(1)
  }
}
