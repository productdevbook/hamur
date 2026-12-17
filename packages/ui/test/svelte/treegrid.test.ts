import { afterEach, describe, it } from 'vitest'
import { expectCheckboxes, expectSort, expectToggle, expectTreegrid } from '../treegrid-fixture.ts'
import TreegridFixture from './fixtures/TreegridFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('Treegrid', () => {
  it('renders every part with its classes, the row headers indented by level', async () => {
    await mount(TreegridFixture, { class: 'mt-7' })
    expectTreegrid('mt-7')
  })

  it('fills a checkbox while checked and shows a dash while some descendants are', async () => {
    await mount(TreegridFixture, { class: 'mt-7' })
    expectCheckboxes()
  })

  it('names the sort trigger and draws its three arrows keyed on the direction', async () => {
    await mount(TreegridFixture, { class: 'mt-7' })
    expectSort()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await mount(TreegridFixture, { class: 'mt-7' })
    await expectToggle(interact)
  })
})
