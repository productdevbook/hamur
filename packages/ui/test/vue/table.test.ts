import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '../../vue/table'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const extra = { class: 'mt-7' }

function example() {
  return h(Table, { ...extra, 'data-testid': 'table' }, () => [
    h(TableCaption, extra, () => 'Invoices'),
    h(TableHeader, extra, () => h(TableRow, extra, () => h(TableHead, extra, () => 'Invoice'))),
    h(TableBody, extra, () => h(TableRow, null, () => h(TableCell, extra, () => 'INV001'))),
    h(TableFooter, extra, () => h(TableRow, null, () => h(TableCell, null, () => 'Total'))),
  ])
}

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
      await render(example)
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(part.className).toBe(cn(className, 'mt-7'))
    },
  )

  it('wraps the table in a scrolling container that class and attributes do not reach', async () => {
    await render(example)
    const container = slot('table-container')!
    expect(container.tagName).toBe('DIV')
    expect(container.className).toBe(styles.tableContainerClassName)
    expect(container.hasAttribute('data-testid')).toBe(false)
    expect(container.firstElementChild).toBe(slot('table'))
    expect(slot('table')!.getAttribute('data-testid')).toBe('table')
  })
})
