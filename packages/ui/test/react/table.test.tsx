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
} from '../../react/table.tsx'
import * as styles from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <Table className="mt-7">
      <TableCaption className="mt-7">Invoices</TableCaption>
      <TableHeader className="mt-7">
        <TableRow className="mt-7">
          <TableHead className="mt-7">Invoice</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="mt-7">
        <TableRow>
          <TableCell className="mt-7">INV001</TableCell>
        </TableRow>
      </TableBody>
      <TableFooter className="mt-7">
        <TableRow>
          <TableCell>Total</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )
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
    'renders <$tag data-slot="$slot"> with its classes and className last',
    async ({ slot: name, tag, className }) => {
      await render(<Example />)
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(part.className).toBe(cn(className, 'mt-7'))
    },
  )

  it('wraps the table in a scrolling container that className does not reach', async () => {
    await render(<Example />)
    const container = slot('table-container')!
    expect(container.tagName).toBe('DIV')
    expect(container.className).toBe(styles.tableContainerClassName)
    expect(container.firstElementChild).toBe(slot('table'))
  })
})
