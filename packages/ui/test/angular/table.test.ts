import { afterEach, describe, expect, it } from 'vitest'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '../../angular/table/table.ts'
import * as styles from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
]

const example = `
  <div uiTable [class]="'mt-7'">
    <caption uiTableCaption [class]="'mt-7'">Invoices</caption>
    <thead uiTableHeader [class]="'mt-7'">
      <tr uiTableRow [class]="'mt-7'">
        <th uiTableHead [class]="'mt-7'">Invoice</th>
      </tr>
    </thead>
    <tbody uiTableBody [class]="'mt-7'">
      <tr uiTableRow>
        <td uiTableCell [class]="'mt-7'">INV001</td>
      </tr>
    </tbody>
    <tfoot uiTableFooter [class]="'mt-7'">
      <tr uiTableRow>
        <td uiTableCell>Total</td>
      </tr>
    </tfoot>
  </div>
`

describe('Table', () => {
  it.each([
    { slot: 'table', tag: 'table', className: styles.tableClassName },
    { slot: 'table-caption', tag: 'caption', className: styles.tableCaptionClassName },
    { slot: 'table-header', tag: 'thead', className: styles.tableHeaderClassName },
    { slot: 'table-row', tag: 'tr', className: styles.tableRowClassName },
    { slot: 'table-head', tag: 'th', className: styles.tableHeadClassName },
    { slot: 'table-body', tag: 'tbody', className: styles.tableBodyClassName },
    { slot: 'table-cell', tag: 'td', className: styles.tableCellClassName },
    { slot: 'table-footer', tag: 'tfoot', className: styles.tableFooterClassName },
  ])(
    'renders <$tag data-slot="$slot"> with its classes and class last',
    async ({ slot: name, tag, className }) => {
      await renderTemplate(parts, example)
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(classes(part)).toEqual(classesOf(cn(className, 'mt-7')))
    },
  )

  it('makes its element the scrolling container, which class does not reach', async () => {
    await renderTemplate(parts, example)
    const container = slot('table-container')!
    expect(container.tagName).toBe('DIV')
    expect(container.getAttribute('class')).toBe(styles.tableContainerClassName)
    expect(container.firstElementChild).toBe(slot('table'))
    // The content is projected into the table.
    expect(slot('table')!.children[0]).toBe(slot('table-caption'))
    expect(slot('table')!.querySelectorAll('tr')).toHaveLength(3)
  })
})
