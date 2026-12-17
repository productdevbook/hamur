import { afterEach, describe, it } from 'vitest'
import { expectJsonTreeView, expectToggle, expectTypes } from '../json-tree-view-fixture.ts'
import JsonTreeViewFixture from './fixtures/JsonTreeViewFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('JsonTreeView', () => {
  it('renders every part with its classes, the rows indented by level', async () => {
    await mount(JsonTreeViewFixture, { class: 'mt-7' })
    expectJsonTreeView('mt-7')
  })

  it('gives a key, a value and a count their classes and type attributes', async () => {
    await mount(JsonTreeViewFixture, {})
    expectTypes()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await mount(JsonTreeViewFixture, {})
    await expectToggle(interact)
  })
})
