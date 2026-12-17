import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
import {
  Treegrid,
  TreegridBody,
  TreegridCaption,
  TreegridCell,
  TreegridColumnHeader,
  TreegridHeader,
  TreegridRow,
  TreegridRowCheckbox,
  TreegridRowHeader,
  TreegridRowToggle,
  TreegridSelectAllCheckbox,
  TreegridSortTrigger,
} from '../../vue/treegrid'
import {
  expectCheckboxes,
  expectSort,
  expectToggle,
  expectTreegrid,
  getItemChildren,
  itemToStringLabel,
  items,
  sort,
} from '../treegrid-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

async function interact(action: () => void) {
  action()
  await nextTick()
  await nextTick()
}

const Example = () =>
  render(() =>
    h(
      Treegrid,
      {
        'aria-label': 'Files',
        class: 'mt-7',
        items,
        getItemChildren,
        itemToStringLabel,
        defaultExpanded: ['src'],
        defaultValue: ['app'],
        defaultSort: sort,
        selectable: true,
        multiple: true,
        cascade: true,
      },
      () => [
        h(TreegridCaption, null, () => 'Files'),
        h(TreegridHeader, null, () =>
          h(TreegridRow, null, () => [
            h(TreegridColumnHeader, null, () => h(TreegridSelectAllCheckbox)),
            h(TreegridColumnHeader, { column: 'name' }, () =>
              h(TreegridSortTrigger, null, () => 'Name'),
            ),
          ]),
        ),
        h(TreegridBody, null, {
          default: ({ rows }: { rows: { value: string }[] }) =>
            rows.map((row) =>
              h(TreegridRow, { key: row.value, row: row as never }, () => [
                h(TreegridRowHeader, null, () => [
                  h(TreegridRowToggle, { keepMounted: true }),
                  h(TreegridRowCheckbox),
                ]),
                h(TreegridCell, null, () => itemToStringLabel(row.value)),
              ]),
            ),
        }),
      ],
    ),
  )

describe('Treegrid', () => {
  it('renders every part with its classes, the row headers indented by level', async () => {
    await Example()
    expectTreegrid('mt-7')
  })

  it('fills a checkbox while checked and shows a dash while some descendants are', async () => {
    await Example()
    expectCheckboxes()
  })

  it('names the sort trigger and draws its three arrows keyed on the direction', async () => {
    await Example()
    expectSort()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await Example()
    await expectToggle(interact)
  })
})
