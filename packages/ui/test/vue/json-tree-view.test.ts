import { h, nextTick } from 'vue'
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
} from '../../vue/json-tree-view'
import { expectJsonTreeView, expectToggle, expectTypes, value } from '../json-tree-view-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

async function interact(action: () => void) {
  action()
  await nextTick()
  await nextTick()
}

const example = () =>
  render(() =>
    h(
      JsonTreeView,
      { 'aria-label': 'Profile', class: 'mt-7', value, defaultExpandedDepth: 5 },
      {
        default: (node: never) =>
          h(JsonTreeViewItem, { node }, () => [
            h(JsonTreeViewItemContent, null, () => [
              h(JsonTreeViewItemToggle, { keepMounted: true }),
              h(JsonTreeViewKey),
              h(JsonTreeViewValue),
              h(JsonTreeViewCount),
            ]),
            h(JsonTreeViewGroup),
          ]),
      },
    ),
  )

describe('JsonTreeView', () => {
  it('renders every part with its classes, the rows indented by level', async () => {
    await example()
    expectJsonTreeView('mt-7')
  })

  it('gives a key, a value and a count their classes and type attributes', async () => {
    await example()
    expectTypes()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await example()
    await expectToggle(interact)
  })
})
