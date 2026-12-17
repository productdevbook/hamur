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
} from '../../solid/treegrid.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <Treegrid
      aria-label="Files"
      class="mt-7"
      items={items}
      getItemChildren={getItemChildren}
      itemToStringLabel={itemToStringLabel}
      defaultExpanded={['src']}
      defaultValue={['app']}
      defaultSort={sort}
      selectable
      multiple
      cascade
    >
      <TreegridCaption>Files</TreegridCaption>
      <TreegridHeader>
        <TreegridRow>
          <TreegridColumnHeader>
            <TreegridSelectAllCheckbox />
          </TreegridColumnHeader>
          <TreegridColumnHeader column="name">
            <TreegridSortTrigger>Name</TreegridSortTrigger>
          </TreegridColumnHeader>
        </TreegridRow>
      </TreegridHeader>
      <TreegridBody>
        {(row: { value: string }) => (
          <TreegridRow row={row as never}>
            <TreegridRowHeader>
              <TreegridRowToggle keepMounted />
              <TreegridRowCheckbox />
            </TreegridRowHeader>
            <TreegridCell>{itemToStringLabel(row.value)}</TreegridCell>
          </TreegridRow>
        )}
      </TreegridBody>
    </Treegrid>
  )
}

describe('Treegrid', () => {
  it('renders every part with its classes, the row headers indented by level', async () => {
    await render(() => <Example />)
    expectTreegrid('mt-7')
  })

  it('fills a checkbox while checked and shows a dash while some descendants are', async () => {
    await render(() => <Example />)
    expectCheckboxes()
  })

  it('names the sort trigger and draws its three arrows keyed on the direction', async () => {
    await render(() => <Example />)
    expectSort()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await render(() => <Example />)
    await expectToggle(interact)
  })
})
