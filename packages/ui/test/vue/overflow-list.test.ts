import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/overflow-list.ts'
import {
  OverflowList,
  OverflowListHiddenItems,
  OverflowListIndicator,
  OverflowListItem,
} from '../../vue/overflow-list'
import {
  expectHiddenEntries,
  expectOverflowList,
  items,
  visibleCount,
} from '../overflow-list-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  root: styles.overflowListClassName,
  item: styles.overflowListItemClassName,
  indicator: styles.overflowListIndicatorClassName,
}

const example = () =>
  h(OverflowList, { maxVisibleItems: visibleCount }, () => [
    ...items.map((item) => h(OverflowListItem, { key: item, value: item }, () => item)),
    h(OverflowListIndicator, null, {
      default: (state: { hiddenCount: number }) => [
        `${state.hiddenCount} more`,
        h(OverflowListHiddenItems, null, {
          default: (entry: { value?: string }) =>
            h('span', { 'data-hidden-entry': '' }, entry.value),
        }),
      ],
    }),
  ])

describe('OverflowList', () => {
  it('hides the Items past maxVisibleItems and shows the Indicator with the count', async () => {
    await render(example)
    await expectOverflowList(classNames)
  })

  it('lists the hidden Items, in order, through HiddenItems', async () => {
    await render(example)
    await expectHiddenEntries()
  })
})
