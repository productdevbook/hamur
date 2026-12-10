// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRovingFocus } from '../src/index'
import type { RovingFocus, RovingFocusParams } from '../src/index'
import { rovingCompositeList } from '../src/roving-focus'

/**
 * A roving group built from the public engine alone, the way an app author would: plain elements,
 * `tabindex` written from `onTabStopChange`, and the group's `keydown` routed to the engine.
 */

const cleanups: Array<() => void> = []

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
  document.body.innerHTML = ''
})

function setup(params: RovingFocusParams = {}, labels = ['one', 'two', 'three']) {
  const root = document.createElement('div')
  document.body.append(root)
  const roving: RovingFocus = createRovingFocus(() => params)
  const items = labels.map((label) => {
    const item = document.createElement('button')
    item.textContent = label
    item.tabIndex = -1
    root.append(item)
    cleanups.push(
      roving.register(item, {
        onTabStopChange: (stop) => {
          item.tabIndex = stop ? 0 : -1
        },
      }),
    )
    item.addEventListener('focus', (event) => roving.onItemFocus(item, event))
    return item
  })
  root.addEventListener('keydown', (event) => roving.onKeyDown(event))
  cleanups.push(roving.attachRoot(root), () => roving.dispose())
  return { root, items, roving }
}

const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve))

describe('createRovingFocus', () => {
  it('gives the tab stop to the first item once the group is attached', () => {
    const { items, roving } = setup()
    expect(items.map((item) => item.tabIndex)).toEqual([0, -1, -1])
    expect(roving.highlightedIndex).toBe(0)
    expect(roving.indexOf(items[2])).toBe(2)
  })

  it('moves the stop and focus with the arrow keys, wrapping by default', async () => {
    const { items } = setup({ orientation: 'horizontal' })
    items[0].focus()
    press(items[0], 'ArrowRight')
    await flush()
    expect(items.map((item) => item.tabIndex)).toEqual([-1, 0, -1])
    expect(document.activeElement).toBe(items[1])
    press(items[1], 'ArrowLeft')
    press(items[0], 'ArrowLeft')
    await flush()
    expect(document.activeElement).toBe(items[2])
  })

  it('stops at the ends without loopFocus, and Home and End only when enabled', async () => {
    const { items, roving } = setup({ loopFocus: false, orientation: 'horizontal' })
    press(items[0], 'ArrowLeft')
    expect(roving.highlightedIndex).toBe(0)
    press(items[0], 'End')
    expect(roving.highlightedIndex).toBe(0)
    cleanups.splice(0).forEach((cleanup) => cleanup())
    const other = setup({ enableHomeAndEndKeys: true, orientation: 'horizontal' })
    press(other.items[0], 'End')
    await flush()
    expect(other.roving.highlightedIndex).toBe(2)
  })

  it('skips a disabled item and gives the stop to the active item first', () => {
    const root = document.createElement('div')
    document.body.append(root)
    const roving = createRovingFocus()
    const items = ['a', 'b', 'c'].map(() => document.createElement('button'))
    items[0].disabled = true
    items[2].setAttribute('data-composite-item-active', '')
    for (const item of items) {
      root.append(item)
      cleanups.push(roving.register(item))
    }
    root.addEventListener('keydown', (event) => roving.onKeyDown(event))
    cleanups.push(roving.attachRoot(root))
    expect(roving.highlightedIndex).toBe(2)
    roving.highlight(1)
    press(items[1], 'ArrowLeft')
    expect(roving.highlightedIndex).toBe(2)
  })

  it('picks the stop once the items of the same pass registered after the group attached', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    const roving = createRovingFocus()
    const items = ['a', 'b', 'c'].map(() => document.createElement('button'))
    items[2].setAttribute('data-composite-item-active', '')
    root.append(...items)
    cleanups.push(roving.attachRoot(root))
    for (const item of items) cleanups.push(roving.register(item))
    expect(roving.highlightedIndex).toBe(0)
    expect(roving.indexOf(items[0])).toBe(-1)
    await flush()
    expect(roving.indexOf(items[2])).toBe(2)
    expect(roving.highlightedIndex).toBe(2)
  })

  it('applies a later registration at once, once the group holds items', async () => {
    const { root, roving } = setup()
    const added = document.createElement('button')
    root.prepend(added)
    cleanups.push(roving.register(added))
    expect(roving.indexOf(added)).toBe(0)
  })

  it('lets a request cancel the move', () => {
    const onHighlightedIndexChange = vi.fn((_: number, details: { cancel(): void }) =>
      details.cancel(),
    )
    const { items, roving } = setup({ onHighlightedIndexChange })
    press(items[0], 'ArrowDown')
    expect(onHighlightedIndexChange).toHaveBeenCalledTimes(1)
    expect(onHighlightedIndexChange.mock.calls[0][1]).toMatchObject({ reason: 'keyboard' })
    expect(roving.highlightedIndex).toBe(0)
  })

  it('takes the stop to the item that receives focus', () => {
    const { items, roving } = setup()
    items[2].focus()
    expect(roving.highlightedIndex).toBe(2)
    expect(items[2].tabIndex).toBe(0)
  })

  it('reindexes at once when an item is added before the stop', () => {
    const { root, items, roving } = setup()
    roving.highlight(1)
    const first = document.createElement('button')
    root.prepend(first)
    cleanups.push(roving.register(first))
    expect(roving.indexOf(first)).toBe(0)
    expect(roving.elements[roving.highlightedIndex]).toBe(items[1])
  })

  it('follows a controlled index and reports the owner its changes', async () => {
    let index = 1
    const params: RovingFocusParams = {
      get highlightedIndex() {
        return index
      },
      setHighlightedIndex: (next) => {
        index = next
      },
    }
    const { items, roving } = setup(params)
    expect(items[1].tabIndex).toBe(0)
    press(items[1], 'ArrowDown')
    expect(index).toBe(2)
    expect(items[2].tabIndex).toBe(0)
    index = 0
    roving.sync()
    expect(items.map((item) => item.tabIndex)).toEqual([0, -1, -1])
  })

  it.each([
    { name: 'the group item first', groupFirst: true },
    { name: 'the nested component first', groupFirst: false },
  ])('publishes the group item metadata of a shared element with $name', ({ groupFirst }) => {
    const { root, roving } = setup()
    const shared = document.createElement('button')
    root.append(shared)
    const list = rovingCompositeList(roving)
    const own = () => cleanups.push(roving.register(shared, { metadata: { own: true } }))
    const nested = () => {
      list.register(shared, { metadata: { own: false }, index: null, label: undefined } as never)
      cleanups.push(() => list.unregister(shared))
    }
    if (groupFirst) {
      own()
      nested()
    } else {
      nested()
      own()
    }
    expect(roving.map.get(shared)).toMatchObject({ own: true })
  })
})
