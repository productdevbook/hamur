import { afterEach, describe, it } from 'vitest'
import {
  OverflowList,
  OverflowListHiddenItems,
  OverflowListIndicator,
  OverflowListItem,
} from '../../react/overflow-list.tsx'
import * as styles from '../../styles/overflow-list.ts'
import {
  expectHiddenEntries,
  expectOverflowList,
  items,
  visibleCount,
} from '../overflow-list-fixture.ts'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: styles.overflowListClassName,
  item: styles.overflowListItemClassName,
  indicator: styles.overflowListIndicatorClassName,
}

function Example() {
  return (
    <OverflowList maxVisibleItems={visibleCount}>
      {items.map((item) => (
        <OverflowListItem key={item} value={item}>
          {item}
        </OverflowListItem>
      ))}
      <OverflowListIndicator>
        {(state) => (
          <>
            {state.hiddenCount} more
            <OverflowListHiddenItems>
              {(entry) => (
                <span key={entry.index} data-hidden-entry>
                  {entry.value}
                </span>
              )}
            </OverflowListHiddenItems>
          </>
        )}
      </OverflowListIndicator>
    </OverflowList>
  )
}

describe('OverflowList', () => {
  it('hides the Items past maxVisibleItems and shows the Indicator with the count', async () => {
    await render(<Example />)
    await expectOverflowList(classNames)
  })

  it('lists the hidden Items, in order, through HiddenItems', async () => {
    await render(<Example />)
    await expectHiddenEntries()
  })
})
