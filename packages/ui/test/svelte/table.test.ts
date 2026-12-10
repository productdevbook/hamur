import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import TableFixture from './fixtures/TableFixture.svelte'
import { mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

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
      await mount(TableFixture)
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(part.className).toBe(cn(className, 'mt-7'))
    },
  )

  it('wraps the table in a scrolling container that class does not reach', async () => {
    await mount(TableFixture)
    const container = slot('table-container')!
    expect(container.tagName).toBe('DIV')
    expect(container.className).toBe(styles.tableContainerClassName)
    expect(container.firstElementChild).toBe(slot('table'))
  })
})
