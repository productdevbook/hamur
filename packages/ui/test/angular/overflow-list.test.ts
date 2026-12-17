import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  OverflowList,
  OverflowListIndicator,
  OverflowListItem,
} from '../../angular/overflow-list/overflow-list.ts'
import * as styles from '../../styles/overflow-list.ts'
import {
  expectHiddenEntries,
  expectOverflowList,
  items,
  visibleCount,
} from '../overflow-list-fixture.ts'
import { render, unmountAll } from './render.ts'

afterEach(unmountAll)

const classNames = {
  root: styles.overflowListClassName,
  item: styles.overflowListItemClassName,
  indicator: styles.overflowListIndicatorClassName,
}

@Component({
  imports: [OverflowList, OverflowListIndicator, OverflowListItem],
  template: `
    <div uiOverflowList #list="uiOverflowList" [maxVisibleItems]="visibleCount">
      @for (item of items; track item) {
        <div uiOverflowListItem [value]="item">{{ item }}</div>
      }
      <div uiOverflowListIndicator #indicator="uiOverflowListIndicator">
        {{ indicator.state().hiddenCount }} more
        @for (entry of list.hiddenItems(); track entry.index) {
          <span data-hidden-entry>{{ entry.value }}</span>
        }
      </div>
    </div>
  `,
})
class Example {
  readonly items = items
  readonly visibleCount = visibleCount
}

describe('OverflowList', () => {
  it('hides the Items past maxVisibleItems and shows the Indicator with the count', async () => {
    await render(Example)
    await expectOverflowList(classNames)
  })

  it('lists the hidden Items, in order, through hiddenItems', async () => {
    await render(Example)
    await expectHiddenEntries()
  })
})
