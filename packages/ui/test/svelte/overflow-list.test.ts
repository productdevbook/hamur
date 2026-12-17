import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/overflow-list.ts'
import {
  expectHiddenEntries,
  expectOverflowList,
  items,
  visibleCount,
} from '../overflow-list-fixture.ts'
import OverflowListFixture from './fixtures/OverflowListFixture.svelte'
import { mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: styles.overflowListClassName,
  item: styles.overflowListItemClassName,
  indicator: styles.overflowListIndicatorClassName,
}

const props = { items, maxVisibleItems: visibleCount }

describe('OverflowList', () => {
  it('hides the Items past maxVisibleItems and shows the Indicator with the count', async () => {
    await mount(OverflowListFixture, props)
    await expectOverflowList(classNames)
  })

  it('lists the hidden Items, in order, through HiddenItems', async () => {
    await mount(OverflowListFixture, props)
    await expectHiddenEntries()
  })
})
