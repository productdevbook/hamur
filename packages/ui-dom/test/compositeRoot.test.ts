// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CompositeChangeEventDetails } from '@hamur/ui-core'
import { getCompositeDisabledIndices } from '@hamur/ui-core'
import {
  ACTIVE_COMPOSITE_ITEM,
  CompositeRootController,
  getCompositeItemProps,
} from '../src/popups/compositeRoot'
import type { CompositeRootParams } from '../src/popups/compositeRoot'
import { CompositeListController } from '../src/popups/compositeList'
import { gridNavigation } from '../src/popups/gridNavigation'

const isJSDOM = /jsdom/.test(navigator.userAgent)

/**
 * The roving tab stop without a framework. A small adapter renders the items' `tabindex` from the
 * index it holds, registers the items with the list, and routes the Root's `keydown`, `focusin`
 * and `focusout` and each item's `focusin` to the controller as the adapters do.
 */

const cleanups: Array<() => void> = []

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.useRealTimers()
})

interface Options extends Partial<Omit<CompositeRootParams, 'onHighlightedIndexChange'>> {
  items?: string[]
  /** The adapter keeps the index it is given and only reports requests. */
  controlled?: boolean
  onRequest?: (index: number, details: CompositeChangeEventDetails) => void
  /** Builds each item element; a `div` with the label as its text by default. */
  createItem?: (label: string, index: number) => HTMLElement
}

function setup(options: Options = {}) {
  const {
    items: labels = ['one', 'two', 'three'],
    controlled = false,
    onRequest,
    createItem,
    highlightedIndex: initialIndex = 0,
    ...params
  } = options

  const ancestor = document.createElement('section')
  const root = document.createElement('div')
  ancestor.append(root)
  document.body.append(ancestor)

  const items = labels.map((label, index) => {
    const element = createItem?.(label, index) ?? document.createElement('div')
    if (!createItem) {
      element.textContent = label
    }
    root.append(element)
    return element
  })

  const state = { highlightedIndex: initialIndex }
  const requests: Array<{ index: number; details: CompositeChangeEventDetails }> = []
  const setHighlightedIndex = vi.fn((index: number) => {
    if (!controlled) {
      state.highlightedIndex = index
    }
    render()
  })

  const controller = new CompositeRootController(() => ({
    ...params,
    highlightedIndex: state.highlightedIndex,
    setHighlightedIndex,
    onHighlightedIndexChange(index, details) {
      requests.push({ index, details })
      onRequest?.(index, details)
    },
    getRootElement: () => root,
  }))

  const list = new CompositeListController({
    getElementsRef: () => controller.elementsRef,
    getLabelsRef: () => controller.labelsRef,
    onMapChange: controller.onMapChange,
    requestFlush() {},
  })

  function render() {
    controller.elementsRef.current.forEach((element, index) => {
      element?.setAttribute('tabindex', index === state.highlightedIndex ? '0' : '-1')
    })
  }

  function register(element: HTMLElement) {
    list.register(element, { metadata: null, index: null, label: undefined, textRef: undefined })
    const onFocusIn = (event: FocusEvent) => {
      const index = controller.elementsRef.current.indexOf(element)
      getCompositeItemProps({
        index,
        highlightedIndex: state.highlightedIndex,
        highlightItemOnHover: false,
        onHighlightedIndexChange: controller.onHighlightedIndexChange,
        onItemFocus: controller.onItemFocus,
        getElement: () => element,
      }).onFocus(event)
    }
    element.addEventListener('focusin', onFocusIn)
  }

  items.forEach(register)
  list.mount()
  render()

  root.addEventListener('keydown', controller.onKeyDown)
  root.addEventListener('focusin', controller.onFocus)
  root.addEventListener('focusout', controller.onBlur)
  cleanups.push(() => {
    controller.dispose()
    list.dispose()
  })

  return {
    ancestor,
    root,
    items,
    state,
    requests,
    controller,
    setHighlightedIndex,
    insertBefore(reference: HTMLElement, label: string) {
      const element = document.createElement('div')
      element.textContent = label
      root.insertBefore(element, reference)
      register(element)
      list.flushIfDirty()
      render()
      return element
    },
    remove(element: HTMLElement) {
      element.remove()
      list.unregister(element)
      list.flushIfDirty()
      render()
    },
  }
}

function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

async function flushFocus() {
  await Promise.resolve()
}

function withField(create: () => HTMLElement, params: Options = {}) {
  return setup({
    ...params,
    createItem(label) {
      const item = document.createElement('div')
      item.textContent = label
      if (label === 'two') {
        item.append(create())
      }
      return item
    },
    highlightedIndex: 1,
  })
}

function buttons(label: string) {
  const item = document.createElement('button')
  item.textContent = label
  return item
}

describe('CompositeRootController', () => {
  describe('keys', () => {
    it('moves with the arrows of its orientation and focuses the new tab stop', async () => {
      const { items, state } = setup({ orientation: 'horizontal' })
      items[0].focus()

      expect(press(items[0], 'ArrowDown').defaultPrevented).toBe(false)
      expect(state.highlightedIndex).toBe(0)

      expect(press(items[0], 'ArrowRight').defaultPrevented).toBe(true)
      await flushFocus()
      expect(state.highlightedIndex).toBe(1)
      expect(items[1]).toHaveProperty('tabIndex', 0)
      expect(document.activeElement).toBe(items[1])
    })

    it('calls onLoop on a one-dimensional wrap and lands on its return value', async () => {
      const onLoop = vi.fn(() => 1)
      const { items, state } = setup({ highlightedIndex: 2, onLoop })
      items[2].focus()

      const event = press(items[2], 'ArrowDown')
      await flushFocus()

      expect(onLoop).toHaveBeenCalledWith(event, 2, 0)
      expect(state.highlightedIndex).toBe(1)
    })

    it('does not wrap without loopFocus', () => {
      const onLoop = vi.fn((_event: unknown, _prev: number, next: number) => next)
      const { items, state } = setup({ highlightedIndex: 2, loopFocus: false, onLoop })
      items[2].focus()

      expect(press(items[2], 'ArrowDown').defaultPrevented).toBe(false)
      expect(onLoop).not.toHaveBeenCalled()
      expect(state.highlightedIndex).toBe(2)
    })

    it('handles Home and End only when enabled', () => {
      const first = setup({ highlightedIndex: 1 })
      expect(press(first.items[1], 'End').defaultPrevented).toBe(false)
      expect(first.state.highlightedIndex).toBe(1)

      document.body.innerHTML = ''
      const second = setup({ highlightedIndex: 1, enableHomeAndEndKeys: true })
      expect(press(second.items[1], 'End').defaultPrevented).toBe(true)
      expect(second.state.highlightedIndex).toBe(2)
      press(second.items[2], 'Home')
      expect(second.state.highlightedIndex).toBe(0)
    })

    it('ignores a key while a modifier that is not listed is held', () => {
      const { items, state } = setup()
      expect(press(items[0], 'ArrowDown', { shiftKey: true }).defaultPrevented).toBe(false)
      expect(state.highlightedIndex).toBe(0)

      document.body.innerHTML = ''
      const listed = setup({ modifierKeys: ['Shift'] })
      press(listed.items[0], 'ArrowDown', { shiftKey: true })
      expect(listed.state.highlightedIndex).toBe(1)
    })

    it('swaps Left and Right in rtl', () => {
      const { items, state } = setup({ orientation: 'horizontal', direction: 'rtl' })
      press(items[0], 'ArrowLeft')
      expect(state.highlightedIndex).toBe(1)
    })

    it('stops the propagation of a key it handles by default', () => {
      const { ancestor, items } = setup()
      const listener = vi.fn()
      ancestor.addEventListener('keydown', listener)

      press(items[0], 'ArrowDown')
      expect(listener).not.toHaveBeenCalled()

      press(items[1], 'Tab')
      expect(listener).toHaveBeenCalledOnce()
    })

    it('lets a handled key propagate with stopEventPropagation false', () => {
      const { ancestor, items, state } = setup({ stopEventPropagation: false })
      const listener = vi.fn()
      ancestor.addEventListener('keydown', listener)

      press(items[0], 'ArrowDown')
      expect(state.highlightedIndex).toBe(1)
      expect(listener).toHaveBeenCalledOnce()
    })
  })

  describe('containment', () => {
    it('ignores a key and a focus whose target is outside the Root', () => {
      const { controller, state, requests } = setup()
      const popup = document.createElement('div')
      const input = document.createElement('input')
      input.value = 'portaled'
      popup.append(input)
      document.body.append(popup)
      input.setSelectionRange(2, 2)
      const preventDefault = vi.fn()

      controller.onKeyDown({
        key: 'ArrowDown',
        shiftKey: false,
        target: popup,
        getModifierState: () => false,
        preventDefault,
        stopPropagation() {},
      })
      controller.onFocus({ target: input })

      expect(preventDefault).not.toHaveBeenCalled()
      expect(state.highlightedIndex).toBe(0)
      expect(requests).toEqual([])
      expect(input.selectionStart).toBe(2)
    })

    it('moves on a key relayed from outside the Root', () => {
      const { controller, state } = setup()
      const outside = document.createElement('div')
      document.body.append(outside)

      controller.onRelayedKeyDown({
        key: 'ArrowDown',
        shiftKey: false,
        target: outside,
        getModifierState: () => false,
        preventDefault() {},
        stopPropagation() {},
      })

      expect(state.highlightedIndex).toBe(1)
    })

    it('ignores an item focus whose target is outside the item', () => {
      const { controller, items, requests } = setup()
      const onItemFocus = vi.spyOn(controller, 'onItemFocus')
      const outside = document.createElement('button')
      document.body.append(outside)

      getCompositeItemProps({
        index: 2,
        highlightedIndex: 0,
        highlightItemOnHover: false,
        onHighlightedIndexChange: controller.onHighlightedIndexChange,
        onItemFocus: controller.onItemFocus,
        getElement: () => items[2],
      }).onFocus({ target: outside })

      expect(onItemFocus).not.toHaveBeenCalled()
      expect(requests).toEqual([])
    })
  })

  describe('the request', () => {
    it('reports a key move as keyboard with the keydown and the new tab stop', () => {
      const { items, requests } = setup()
      const event = press(items[0], 'ArrowDown')

      expect(requests).toHaveLength(1)
      expect(requests[0].index).toBe(1)
      expect(requests[0].details.reason).toBe('keyboard')
      expect(requests[0].details.event).toBe(event)
      expect(requests[0].details.trigger).toBe(items[1])
    })

    it('leaves the key and the tab stop alone when a keyboard request is canceled', async () => {
      const { ancestor, items, state, setHighlightedIndex } = setup({
        onRequest: (_index, details) => details.cancel(),
      })
      const listener = vi.fn()
      ancestor.addEventListener('keydown', listener)
      items[0].focus()
      setHighlightedIndex.mockClear()

      const event = press(items[0], 'ArrowDown')
      await flushFocus()

      expect(event.defaultPrevented).toBe(false)
      expect(listener).toHaveBeenCalledOnce()
      expect(setHighlightedIndex).not.toHaveBeenCalled()
      expect(state.highlightedIndex).toBe(0)
      expect(document.activeElement).toBe(items[0])
    })

    it('moves and lets the key propagate after allowPropagation()', async () => {
      const { ancestor, items, state } = setup({
        onRequest: (_index, details) => details.allowPropagation(),
      })
      const listener = vi.fn()
      ancestor.addEventListener('keydown', listener)

      const event = press(items[0], 'ArrowDown')
      await flushFocus()

      expect(event.defaultPrevented).toBe(true)
      expect(listener).toHaveBeenCalledOnce()
      expect(state.highlightedIndex).toBe(1)
    })

    it('reports focus entering an item as focus-in, and nothing for the tab stop itself', () => {
      const { items, requests, state } = setup()
      items[0].focus()
      expect(requests).toEqual([])

      items[2].focus()
      expect(requests).toHaveLength(1)
      expect(requests[0].details.reason).toBe('focus-in')
      expect(requests[0].details.event).toBeInstanceOf(FocusEvent)
      expect(requests[0].details.trigger).toBe(items[2])
      expect(state.highlightedIndex).toBe(2)
    })

    it('reports focus entering an element inside an item for that item', () => {
      const { items, requests, state } = setup()
      const inner = document.createElement('button')
      items[1].append(inner)

      inner.focus()

      expect(requests[0].details.reason).toBe('focus-in')
      expect(state.highlightedIndex).toBe(1)
    })

    it('keeps the previous tab stop when a focus-in request is canceled', () => {
      const { items, state } = setup({ onRequest: (_index, details) => details.cancel() })
      items[2].focus()
      expect(document.activeElement).toBe(items[2])
      expect(state.highlightedIndex).toBe(0)
    })

    it('does not report the focus its own key move makes', async () => {
      const { items, requests } = setup({ controlled: true })
      items[0].focus()

      press(items[0], 'ArrowDown')
      await flushFocus()

      expect(document.activeElement).toBe(items[1])
      expect(requests.map((request) => request.details.reason)).toEqual(['keyboard'])
    })

    it('reports a registry change as none', () => {
      const { items, requests, state, insertBefore } = setup({ highlightedIndex: 1 })
      items[1].focus()
      requests.length = 0

      insertBefore(items[0], 'zero')

      expect(requests).toHaveLength(1)
      expect(requests[0].details.reason).toBe('none')
      expect(requests[0].details.trigger).toBe(items[1])
      expect(state.highlightedIndex).toBe(2)
    })

    it('keeps the starting tab stop on its element when an item is inserted before it', () => {
      const { items, requests, state, insertBefore } = setup({
        highlightedIndex: 1,
        followStartingTabStop: true,
      })
      expect(requests).toEqual([])

      insertBefore(items[0], 'zero')

      expect(requests.map((request) => [request.index, request.details.reason])).toEqual([
        [2, 'none'],
      ])
      expect(state.highlightedIndex).toBe(2)
    })

    it('does not let a focus made by the same key pull a moving tab stop back', async () => {
      const { items, root, state, requests } = setup()
      const nested = document.createElement('button')
      items[2].append(nested)
      items[0].focus()
      // A nested Root that does not stop the key moves its own focus first.
      root.addEventListener('keydown', () => queueMicrotask(() => nested.focus()), true)

      press(items[0], 'ArrowDown')
      await flushFocus()

      expect(document.activeElement).toBe(items[1])
      expect(state.highlightedIndex).toBe(1)
      expect(requests.map((request) => request.details.reason)).toEqual(['keyboard'])
    })

    it('reports an out-of-range controlled index with none and does not rewrite it', () => {
      const { requests, state } = setup({ controlled: true, highlightedIndex: 7 })
      expect(requests).toHaveLength(1)
      expect(requests[0].index).toBe(0)
      expect(requests[0].details.reason).toBe('none')
      expect(state.highlightedIndex).toBe(7)
    })
  })

  describe('fields', () => {
    it.each([
      { name: 'select', create: () => document.createElement('select') },
      {
        name: 'number input',
        create: () => Object.assign(document.createElement('input'), { type: 'number' }),
      },
      {
        name: 'email input',
        create: () => Object.assign(document.createElement('input'), { type: 'email' }),
      },
      {
        name: 'range input',
        create: () => Object.assign(document.createElement('input'), { type: 'range' }),
      },
      {
        name: 'editable element',
        create: () => {
          const element = document.createElement('span')
          element.setAttribute('contenteditable', '')
          return element
        },
      },
    ])('leaves every arrow to a $name', ({ create }) => {
      const { items, state } = withField(create)
      const field = items[1].lastElementChild!

      for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        expect(press(field, key).defaultPrevented).toBe(false)
      }
      expect(state.highlightedIndex).toBe(1)
    })

    it('moves from a checkbox input like from a button', () => {
      const { items, state } = withField(() =>
        Object.assign(document.createElement('input'), { type: 'checkbox' }),
      )
      press(items[1].lastElementChild!, 'ArrowDown')
      expect(state.highlightedIndex).toBe(2)
    })

    it('moves from a disabled field', () => {
      const { items, state } = withField(() => {
        const select = document.createElement('select')
        select.setAttribute('aria-disabled', 'true')
        return select
      })
      press(items[1].lastElementChild!, 'ArrowDown')
      expect(state.highlightedIndex).toBe(2)
    })

    it('leaves a text input only at the boundary in the key direction', () => {
      const { items, state } = withField(() =>
        Object.assign(document.createElement('input'), { type: 'text', value: 'abc' }),
      )
      const input = items[1].lastElementChild as HTMLInputElement

      input.setSelectionRange(1, 1)
      press(input, 'ArrowRight')
      expect(state.highlightedIndex).toBe(1)

      input.setSelectionRange(3, 3)
      press(input, 'ArrowRight', { shiftKey: true })
      press(input, 'ArrowLeft')
      expect(state.highlightedIndex).toBe(1)

      press(input, 'ArrowRight')
      expect(state.highlightedIndex).toBe(2)
    })

    it('selects the text of a text input a press focuses by default', () => {
      const { items, controller } = withField(() =>
        Object.assign(document.createElement('input'), { type: 'text', value: 'abcd' }),
      )
      const input = items[1].lastElementChild as HTMLInputElement
      input.setSelectionRange(2, 2)
      controller.onPointerDown({ target: input })
      input.focus()
      expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4])
    })

    it('leaves the caret of a text input a press focuses with keepCaretOnPress', () => {
      const { items, controller } = withField(
        () => Object.assign(document.createElement('input'), { type: 'text', value: 'abcd' }),
        { keepCaretOnPress: true },
      )
      const input = items[1].lastElementChild as HTMLInputElement
      input.setSelectionRange(2, 2)
      controller.onPointerDown({ target: input })
      input.focus()
      expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2])

      input.blur()
      document.dispatchEvent(new Event('pointerup'))
      input.focus()
      expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4])
    })

    it('selects the text of a text input that receives focus inside the Root', () => {
      const { items } = withField(() =>
        Object.assign(document.createElement('input'), { type: 'text', value: 'abcd' }),
      )
      const input = items[1].lastElementChild as HTMLInputElement
      input.focus()
      expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4])
    })
  })

  describe('grid', () => {
    const cells = ['1', '2', '3', '4', '5', '6', '7', '8']

    it('moves by row with Up and Down and within the row with Left and Right', () => {
      const { items, state } = setup({ items: cells, grid: gridNavigation({ cols: 3 }) })

      press(items[0], 'ArrowDown')
      expect(state.highlightedIndex).toBe(3)
      press(items[3], 'ArrowRight')
      expect(state.highlightedIndex).toBe(4)
      press(items[4], 'ArrowUp')
      expect(state.highlightedIndex).toBe(1)
    })

    it('prevents a grid move outside the orientation', () => {
      const { items, state } = setup({
        items: cells,
        orientation: 'horizontal',
        grid: gridNavigation({ cols: 3 }),
      })
      expect(press(items[0], 'ArrowDown').defaultPrevented).toBe(true)
      expect(state.highlightedIndex).toBe(3)
    })

    it('skips a disabled cell in the column', () => {
      const { items, state } = setup({
        items: cells,
        disabledIndices: [3],
        grid: gridNavigation({ cols: 3 }),
      })
      press(items[0], 'ArrowDown')
      expect(state.highlightedIndex).toBe(6)
    })

    it('calls onLoop on a wrap within the row', () => {
      const onLoop = vi.fn(() => 3)
      const { items, state } = setup({
        items: cells,
        highlightedIndex: 2,
        onLoop,
        grid: gridNavigation({ cols: 3 }),
      })
      press(items[2], 'ArrowRight')
      expect(onLoop).toHaveBeenCalledOnce()
      expect(state.highlightedIndex).toBe(3)
    })

    it('reaches the first and last item with Home and End', () => {
      const { items, state } = setup({
        items: cells,
        highlightedIndex: 4,
        enableHomeAndEndKeys: true,
        grid: gridNavigation({ cols: 3 }),
      })
      press(items[4], 'End')
      expect(state.highlightedIndex).toBe(7)
      press(items[7], 'Home')
      expect(state.highlightedIndex).toBe(0)
    })

    it('keeps the modifier and field guards', () => {
      const { items, state } = setup({
        items: cells,
        grid: gridNavigation({ cols: 3 }),
        createItem(label) {
          const item = document.createElement('div')
          item.textContent = label
          if (label === '1') {
            item.append(document.createElement('select'))
          }
          return item
        },
      })
      expect(press(items[0], 'ArrowDown', { ctrlKey: true }).defaultPrevented).toBe(false)
      expect(press(items[0].lastElementChild!, 'ArrowDown').defaultPrevented).toBe(false)
      expect(state.highlightedIndex).toBe(0)
    })

    it('clamps a move into the short last row to its last cell', () => {
      const { items, state } = setup({
        items: cells,
        highlightedIndex: 5,
        loopFocus: false,
        grid: gridNavigation({ cols: 3 }),
      })
      press(items[5], 'ArrowDown')
      expect(state.highlightedIndex).toBe(7)
    })

    it('keeps Left and Right within the row with both', () => {
      const { items, state } = setup({
        items: cells,
        highlightedIndex: 2,
        loopFocus: false,
        grid: gridNavigation({ cols: 3 }),
      })
      expect(press(items[2], 'ArrowRight').defaultPrevented).toBe(false)
      expect(state.highlightedIndex).toBe(2)
    })

    it('lands on a row-to-row wrap that onLoop returns', () => {
      const { items, state } = setup({
        items: cells,
        highlightedIndex: 2,
        onLoop: (_event: unknown, prev: number) => prev + 1,
        grid: gridNavigation({ cols: 3 }),
      })
      press(items[2], 'ArrowRight')
      expect(state.highlightedIndex).toBe(3)
    })

    it('spans cells with itemSizes', () => {
      const { items, state } = setup({
        items: ['wide', 'a', 'b', 'c'],
        grid: gridNavigation({
          cols: 2,
          itemSizes: [
            { width: 2, height: 1 },
            { width: 1, height: 1 },
            { width: 1, height: 1 },
            { width: 1, height: 1 },
          ],
        }),
      })
      press(items[0], 'ArrowDown')
      expect(state.highlightedIndex).toBe(1)
      press(items[1], 'ArrowRight')
      expect(state.highlightedIndex).toBe(2)
      press(items[2], 'ArrowUp')
      expect(state.highlightedIndex).toBe(0)
    })
  })

  describe('typeahead', () => {
    const fruits = ['apple', 'banana', 'blueberry', 'cherry']

    it('moves to the next item whose label starts with the typed text', async () => {
      const { items, state, requests } = setup({ items: fruits, typeahead: true })
      items[0].focus()

      const event = press(items[0], 'b')
      await flushFocus()

      expect(event.defaultPrevented).toBe(true)
      expect(state.highlightedIndex).toBe(1)
      expect(requests[0].details.reason).toBe('keyboard')
      expect(document.activeElement).toBe(items[1])

      press(items[1], 'b')
      expect(state.highlightedIndex).toBe(2)
    })

    it('leaves a key without a match alone', () => {
      const { items, state } = setup({ items: fruits, typeahead: true })
      expect(press(items[0], 'z').defaultPrevented).toBe(false)
      expect(state.highlightedIndex).toBe(0)
    })

    it('is off by default', () => {
      const { items, state } = setup({ items: fruits })
      expect(press(items[0], 'c').defaultPrevented).toBe(false)
      expect(state.highlightedIndex).toBe(0)
    })

    it('ignores Ctrl, Meta and Alt', () => {
      const { items, state } = setup({ items: fruits, typeahead: true })
      press(items[0], 'c', { ctrlKey: true })
      press(items[0], 'c', { metaKey: true })
      press(items[0], 'c', { altKey: true })
      expect(state.highlightedIndex).toBe(0)
    })

    it('skips an item the disabled indices skip', () => {
      const { items, state } = setup({ items: fruits, typeahead: true, disabledIndices: [1] })
      press(items[0], 'b')
      expect(state.highlightedIndex).toBe(2)
    })

    it('ignores a key typed in a text input', () => {
      const { items, state } = setup({
        items: fruits,
        typeahead: true,
        createItem(label) {
          const item = document.createElement('div')
          item.textContent = label
          if (label === 'apple') {
            item.append(document.createElement('input'))
          }
          return item
        },
      })
      expect(press(items[0].lastElementChild!, 'c').defaultPrevented).toBe(false)
      expect(state.highlightedIndex).toBe(0)
    })

    it('ends the session after 500 ms and when focus leaves the Root', () => {
      vi.useFakeTimers()
      const { items, state } = setup({ items: ['ab', 'ac', 'b'], typeahead: true })
      items[0].focus()

      press(items[0], 'a')
      press(items[1], 'c')
      expect(state.highlightedIndex).toBe(1)

      vi.advanceTimersByTime(500)
      press(items[1], 'b')
      expect(state.highlightedIndex).toBe(2)

      vi.advanceTimersByTime(500)
      press(items[2], 'a')
      expect(state.highlightedIndex).toBe(0)
      const outside = document.createElement('button')
      document.body.append(outside)
      outside.focus()
      press(items[0], 'c')
      expect(state.highlightedIndex).toBe(0)
    })
  })

  describe('registration', () => {
    it('gives the first tab stop to the first enabled item without reading styles', () => {
      const getComputedStyle = vi.spyOn(window, 'getComputedStyle')
      const { state } = setup({
        createItem(label) {
          const item = document.createElement('button')
          item.textContent = label
          item.disabled = label === 'one'
          return item
        },
      })
      expect(state.highlightedIndex).toBe(1)
      expect(getComputedStyle).not.toHaveBeenCalled()
    })

    it('does not give the first tab stop to an active item the disabled indices skip', () => {
      const { state } = setup({
        highlightedIndex: 1,
        disabledIndices: [2],
        createItem(label) {
          const item = document.createElement('div')
          item.textContent = label
          if (label === 'three') {
            item.setAttribute(ACTIVE_COMPOSITE_ITEM, '')
          }
          return item
        },
      })
      expect(state.highlightedIndex).toBe(0)
    })

    it('keeps the first tab stop on an aria-disabled active item without disabled indices', () => {
      const { state } = setup({
        createItem(label) {
          const item = document.createElement('div')
          item.textContent = label
          if (label === 'three') {
            item.setAttribute(ACTIVE_COMPOSITE_ITEM, '')
            item.setAttribute('aria-disabled', 'true')
          }
          return item
        },
      })
      expect(state.highlightedIndex).toBe(2)
    })

    it('gives the first tab stop to the active item', () => {
      const { state } = setup({
        createItem(label) {
          const item = document.createElement('div')
          item.textContent = label
          if (label === 'three') {
            item.setAttribute(ACTIVE_COMPOSITE_ITEM, '')
          }
          return item
        },
      })
      expect(state.highlightedIndex).toBe(2)
    })

    it('moves a tab stop that becomes skipped to the first enabled item', () => {
      const disabledIndices: number[] = []
      const { controller, state, requests } = setup({ highlightedIndex: 1, disabledIndices })
      disabledIndices.push(
        ...getCompositeDisabledIndices([
          { index: 0, disabled: true, focusableWhenDisabled: false },
          { index: 1, disabled: true, focusableWhenDisabled: false },
        ]),
      )

      controller.onDisabledIndicesChange()

      expect(state.highlightedIndex).toBe(2)
      expect(requests[0].details.reason).toBe('none')
    })

    it('moves the tab stop when its item is removed', () => {
      const { items, state, remove } = setup({ highlightedIndex: 2 })
      items[2].focus()
      remove(items[2])
      expect(state.highlightedIndex).toBe(0)
    })
  })

  describe('a hidden tab stop', () => {
    it('moves to the first rendered, enabled item when its item gets hidden', async () => {
      const { items, state, requests } = setup({ highlightedIndex: 0, createItem: buttons })
      ;(items[1] as HTMLButtonElement).disabled = true

      items[0].hidden = true
      await flushFocus()

      expect(state.highlightedIndex).toBe(2)
      expect(items[2].getAttribute('tabindex')).toBe('0')
      expect(requests.at(-1)?.details.reason).toBe('none')
    })

    // A browser takes the focus from an element that gets hidden.
    it.skipIf(!isJSDOM)('stays on the item that holds focus when it gets hidden', async () => {
      const { items, state } = setup({ highlightedIndex: 0, createItem: buttons })
      items[0].focus()
      expect(document.activeElement).toBe(items[0])

      items[0].hidden = true
      await flushFocus()

      expect(state.highlightedIndex).toBe(0)
    })

    it('stays when another item gets hidden', async () => {
      const { items, state, setHighlightedIndex } = setup({
        highlightedIndex: 0,
        createItem: buttons,
      })
      setHighlightedIndex.mockClear()

      items[1].hidden = true
      await flushFocus()

      expect(state.highlightedIndex).toBe(0)
      expect(setHighlightedIndex).not.toHaveBeenCalled()
    })

    it('stops watching when disposed', async () => {
      const { items, state, controller } = setup({ highlightedIndex: 0, createItem: buttons })
      controller.dispose()

      items[0].hidden = true
      await flushFocus()

      expect(state.highlightedIndex).toBe(0)
    })
  })
})
