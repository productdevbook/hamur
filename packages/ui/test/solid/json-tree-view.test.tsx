import { afterEach, describe, it } from 'vitest'
import {
  JsonTreeView,
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
} from '../../solid/json-tree-view.tsx'
import { expectJsonTreeView, expectToggle, expectTypes, value } from '../json-tree-view-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <JsonTreeView aria-label="Profile" class="mt-7" value={value} defaultExpandedDepth={5}>
      {(node) => (
        <JsonTreeViewItem node={node}>
          <JsonTreeViewItemContent>
            <JsonTreeViewItemToggle keepMounted />
            <JsonTreeViewKey />
            <JsonTreeViewValue />
            <JsonTreeViewCount />
          </JsonTreeViewItemContent>
          <JsonTreeViewGroup />
        </JsonTreeViewItem>
      )}
    </JsonTreeView>
  )
}

describe('JsonTreeView', () => {
  it('renders every part with its classes, the rows indented by level', async () => {
    await render(() => <Example />)
    expectJsonTreeView('mt-7')
  })

  it('gives a key, a value and a count their classes and type attributes', async () => {
    await render(() => <Example />)
    expectTypes()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await render(() => <Example />)
    await expectToggle(interact)
  })
})
