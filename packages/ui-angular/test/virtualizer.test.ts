import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Virtualizer, VirtualizerItem, VirtualizerRow } from '../src/virtualizer'
import type { VirtualizerActiveItem, VirtualizerRange } from '../src/virtualizer'
import { act, flush, isJSDOM, render, screen, waitFor } from './helpers'

const ROW_SIZE = 32
const TARGET = 40

const row = (index: number) => screen.getByTestId(`row-${index}`)
const virtualizer = () => screen.getByTestId('virtualizer')

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
const frame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })

async function settle() {
  await frame()
  await frame()
  await wait(150)
  await frame()
  await frame()
  await flush()
}

async function scrollTop(element: HTMLElement, top: number) {
  await act(() => {
    element.scrollTop = top
  })
  await settle()
}

function isBefore(a: Element, b: Element) {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
}

function isHiddenFromAT(element: Element) {
  return element.closest('[hidden], [aria-hidden="true"], [inert]') !== null
}

function list(options: { activeIndex?: number | VirtualizerActiveItem; keepMounted?: number[] }) {
  @Component({
    imports: [Virtualizer, VirtualizerItem, VirtualizerRow],
    template: `<button type="button">Before</button>
      <div role="list" aria-label="Rows">
        <div
          hamurVirtualizer
          data-testid="virtualizer"
          style="height: 256px"
          [items]="items"
          [activeIndex]="activeIndex"
          [keepMounted]="keepMounted"
          (rangeChange)="onRangeChange($event)"
        >
          <ng-template hamurVirtualizerItem let-item let-index="index" let-props="props">
            <div
              [hamurVirtualizerRow]="props"
              role="listitem"
              tabindex="-1"
              [attr.data-testid]="'row-' + index"
            >
              <div style="height: 32px">Row {{ item }}</div>
            </div>
          </ng-template>
        </div>
      </div>`,
  })
  class List {
    items = Array.from({ length: 1000 }, (_, index) => index)
    activeIndex = options.activeIndex
    keepMounted = options.keepMounted ?? []
    onRangeChange = vi.fn<(range: VirtualizerRange) => void>()
  }
  return List
}

describe('Virtualizer smoke', () => {
  it('renders the starting rows from the item template, with their ARIA', async () => {
    await render(list({}))
    expect(row(0)).toHaveTextContent('Row 0')
    expect(row(0)).toHaveAttribute('aria-setsize', '1000')
    expect(row(0)).toHaveAttribute('aria-posinset', '1')
    expect(screen.queryByTestId('row-999')).toBe(null)
  })
})

describe.skipIf(isJSDOM)('Virtualizer (templates)', () => {
  it.each([
    {
      name: 'the activeIndex row with no DOM focus',
      options: { activeIndex: { index: TARGET, scroll: false } },
    },
    { name: 'a keepMounted row', options: { keepMounted: [TARGET] } },
  ])(
    "keeps $name mounted after the window when the range's exclusive end equals its index",
    async ({ options }) => {
      const { component } = await render(list(options))
      const { onRangeChange } = component
      await scrollTop(virtualizer(), 1000)
      await act(() => {
        ;(document.activeElement as HTMLElement | null)?.blur()
      })
      const lastRange = () => onRangeChange.mock.calls.at(-1)?.[0] as VirtualizerRange
      await waitFor(() => {
        expect(lastRange().end).toBeGreaterThan(TARGET)
      })

      let top = 1000
      while (lastRange().end > TARGET && top > 0) {
        const calls = onRangeChange.mock.calls.length
        top -= ROW_SIZE
        await scrollTop(virtualizer(), top)
        await waitFor(() => {
          expect(onRangeChange.mock.calls.length).toBeGreaterThan(calls)
        })
      }

      expect(lastRange().end).toBe(TARGET)
      expect(row(TARGET).isConnected).toBe(true)
      expect(isBefore(row(TARGET - 1), row(TARGET))).toBe(true)
      expect(isHiddenFromAT(row(TARGET))).toBe(false)
    },
  )

  it('does not fire rangeChange for a scroll inside the same range', async () => {
    const { component } = await render(list({}))
    const { onRangeChange } = component
    await scrollTop(virtualizer(), 500 * ROW_SIZE)
    const calls = onRangeChange.mock.calls.length

    await scrollTop(virtualizer(), 500 * ROW_SIZE + 1)

    expect(onRangeChange).toHaveBeenCalledTimes(calls)
  })
})
