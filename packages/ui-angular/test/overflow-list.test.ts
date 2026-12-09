import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { OverflowList } from '../src/overflow-list'
import type {
  OverflowListRootChangeEventDetails,
  OverflowListRootHiddenItem,
} from '../src/overflow-list'
import { Tabs } from '../src/tabs'
import { flush, isJSDOM, render, screen } from './helpers'

const hiddenIds = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="item-"]'))
    .filter((element) => element.hasAttribute('hidden'))
    .map((element) => element.getAttribute('data-testid')!.slice(5))

describe('OverflowList smoke', () => {
  it.skipIf(!isJSDOM)(
    'hides the Items past the cap and reports them through the Indicator, hiddenItems() and the callback',
    async () => {
      const calls: [OverflowListRootHiddenItem[], OverflowListRootChangeEventDetails][] = []
      @Component({
        imports: [OverflowList],
        template: `<div
          hamurOverflowListRoot
          #list="hamurOverflowListRoot"
          [maxVisibleItems]="cap()"
          [onHiddenItemsChange]="changed"
          data-testid="root"
        >
          @for (id of ids(); track id) {
            <div hamurOverflowListItem [value]="id" [attr.data-testid]="'item-' + id">{{ id }}</div>
          }
          <div
            hamurOverflowListIndicator
            #indicator="hamurOverflowListIndicator"
            data-testid="indicator"
          >
            <button type="button" [attr.aria-label]="indicator.state().label" data-testid="trigger">
              +{{ indicator.state().hiddenCount }}
            </button>
          </div>
          <ul data-testid="hidden-list">
            @for (entry of list.hiddenItems(); track entry.index) {
              <li [attr.data-testid]="'entry-' + entry.index">{{ entry.value }}</li>
            }
          </ul>
        </div>`,
      })
      class Host {
        ids = signal(['A', 'B', 'C', 'D', 'E'])
        cap = signal<number | undefined>(3)
        changed = (
          items: OverflowListRootHiddenItem[],
          details: OverflowListRootChangeEventDetails,
        ) => calls.push([items, details])
      }
      await render(Host)
      await flush()

      expect(hiddenIds()).toEqual(['D', 'E'])
      expect(screen.getByTestId('root')).toHaveAttribute('data-overflowing')
      expect(screen.getByTestId('indicator')).not.toHaveAttribute('hidden')
      expect(screen.getByTestId('indicator')).toHaveAttribute('data-hidden-count', '2')
      expect(screen.getByTestId('trigger')).toHaveAttribute('aria-label', 'More items')
      expect(screen.getByTestId('trigger')).toHaveTextContent('+2')
      expect(screen.getByTestId('entry-3')).toHaveTextContent('D')
      expect(screen.getByTestId('entry-4')).toHaveTextContent('E')
      expect(calls).toHaveLength(1)
      expect(calls[0][0]).toEqual([
        { value: 'D', index: 3 },
        { value: 'E', index: 4 },
      ])
      expect(calls[0][1].reason).toBe('initial')
    },
  )

  it.skipIf(!isJSDOM)('applies priority and pinned from the first layout', async () => {
    @Component({
      imports: [OverflowList],
      template: `<div hamurOverflowListRoot [maxVisibleItems]="cap" data-testid="root">
        <div hamurOverflowListItem value="A" [priority]="1" data-testid="item-A">A</div>
        <div hamurOverflowListItem value="B" data-testid="item-B">B</div>
        <div hamurOverflowListItem value="C" [pinned]="true" data-testid="item-C">C</div>
        <div hamurOverflowListIndicator data-testid="indicator"></div>
      </div>`,
    })
    class Host {
      cap = 2
    }
    await render(Host)
    await flush()

    expect(hiddenIds()).toEqual(['B'])
    expect(screen.getByTestId('item-C')).toHaveAttribute('data-pinned')
  })

  it.skipIf(!isJSDOM)(
    'moves the tab stop off a hidden selected tab, so Tab still reaches the tab list',
    async () => {
      @Component({
        imports: [OverflowList, Tabs],
        template: `<button type="button" data-testid="before">before</button>
          <div hamurTabsRoot defaultValue="a">
            <div
              hamurTabsList
              hamurOverflowListRoot
              collapseFrom="start"
              [maxVisibleItems]="3"
              aria-label="Sections"
              data-testid="root"
            >
              @for (id of ids; track id) {
                <button
                  hamurTabsTab
                  hamurOverflowListItem
                  [value]="id"
                  [attr.data-testid]="'item-' + id"
                >
                  {{ id }}
                </button>
              }
              <div hamurOverflowListIndicator data-testid="indicator"></div>
            </div>
          </div>`,
      })
      class Host {
        ids = ['a', 'b', 'c', 'd', 'e']
      }
      const { user } = await render(Host)
      await flush()
      await flush()

      expect(hiddenIds()).toEqual(['a', 'b'])
      const stops = Array.from(
        document.querySelectorAll<HTMLElement>('[data-testid="root"] [tabindex="0"]'),
      ).filter((element) => !element.closest('[hidden]'))
      expect(stops.map((element) => element.getAttribute('data-testid'))).toEqual(['item-c'])

      screen.getByTestId('before').focus()
      await user.tab()
      expect(document.activeElement).toBe(screen.getByTestId('item-c'))
    },
  )
})
