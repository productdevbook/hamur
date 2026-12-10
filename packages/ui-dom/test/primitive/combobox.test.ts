// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadCombobox() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { enableActions } = await import('@hamur/ui-core/action')
  enableActions()
  const { comboboxPrimitive } = await import('../../src/combobox-primitive')
  const { autocompletePrimitive } = await import('../../src/autocomplete')
  return { ...k, kernel, comboboxPrimitive, autocompletePrimitive }
}

function press(element: Element) {
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
}

function key(element: Element, name: string) {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name }),
  )
}

function type(input: HTMLInputElement, text: string) {
  input.value = text
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const click = (element: Element) =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))

describe('Combobox and Autocomplete through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadCombobox>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadCombobox()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (
    primitive: 'comboboxPrimitive' | 'autocompletePrimitive',
    options: Record<string, unknown> = {},
  ) => s.kernel.createInstance(s[primitive], { host: s.testHost.host(), options })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const api = (instance: ReturnType<typeof create>) => instance.api as any
  /** The popup and its items without the input slot: the caller renders the input. */
  const setupList = (instance: ReturnType<typeof create>, values = ['apple', 'banana']) => {
    render(instance, 'portal', { tag: 'div' })
    const positioner = render(instance, 'positioner', { tag: 'div', props: { id: 'd-pos' } })
    const popup = render(instance, 'popup', { tag: 'div', props: { id: 'd-popup' } }).element
    positioner.element.append(popup)
    const list = render(instance, 'list', {
      tag: 'div',
      props: { id: 'd-list' },
      container: () => popup,
    }).element
    return values.map(
      (value) =>
        render(instance, 'item', {
          tag: 'div',
          props: { id: `d-${value}`, value },
          container: () => list,
        }).element,
    )
  }
  const detachedInput = (instance: ReturnType<typeof create>, text: string) => {
    const textarea = document.createElement('textarea')
    textarea.value = text
    document.body.append(textarea)
    unmounts.push(api(instance).bindDetachedInput(textarea))
    return textarea
  }
  const setup = (instance: ReturnType<typeof create>, id = 'cb', values = ['apple', 'banana']) => {
    const input = render(instance, 'input', { tag: 'input', props: { id: `${id}-input` } })
      .element as HTMLInputElement
    const trigger = render(instance, 'trigger', {
      tag: 'button',
      props: { id: `${id}-trigger` },
    }).element
    render(instance, 'portal', { tag: 'div' })
    const positioner = render(instance, 'positioner', {
      tag: 'div',
      props: { id: `${id}-pos` },
    }).element
    const popup = render(instance, 'popup', { tag: 'div', props: { id: `${id}-popup` } }).element
    positioner.append(popup)
    const list = render(instance, 'list', {
      tag: 'div',
      props: { id: `${id}-list` },
      container: () => popup,
    }).element
    const items = values.map(
      (value) =>
        render(instance, 'item', {
          tag: 'div',
          props: { id: `${id}-${value}`, value },
          container: () => list,
        }).element,
    )
    return { input, trigger, popup, list, items }
  }

  describe.each([
    { name: 'Combobox', primitive: 'comboboxPrimitive' as const },
    { name: 'Autocomplete', primitive: 'autocompletePrimitive' as const },
  ])('$name asleep', ({ primitive }) => {
    it('adds no document listener for 100 closed instances, and the first press opens one', () => {
      const added = vi.spyOn(document, 'addEventListener')
      const instances = Array.from({ length: 100 }, () => create(primitive))
      const triggers = instances.map((instance, index) => setup(instance, `c-${index}`).trigger)
      expect(added).toHaveBeenCalledTimes(0)
      expect(instances.some((instance) => instance.awake)).toBe(false)

      press(triggers[7])
      expect(instances[7].awake).toBe(true)
      expect(instances[7].state.open).toBe(true)
      expect(instances.filter((instance) => instance.awake)).toHaveLength(1)
    })
  })

  describe('Combobox', () => {
    it('is a combobox input that controls the list while open', () => {
      const { input, trigger } = setup(create('comboboxPrimitive'))
      expect(input.getAttribute('role')).toBe('combobox')
      expect(input.getAttribute('aria-expanded')).toBe('false')
      expect(input.getAttribute('aria-autocomplete')).toBe('list')
      expect(input.hasAttribute('aria-controls')).toBe(false)
      press(trigger)
      expect(input.getAttribute('aria-expanded')).toBe('true')
      expect(input.getAttribute('aria-controls')).toBe('cb-list')
    })

    it('opens with ArrowDown and highlights through the listbox engine', async () => {
      const instance = create('comboboxPrimitive')
      const { input, items } = setup(instance)
      input.focus()
      key(input, 'ArrowDown')
      expect(instance.state.open).toBe(true)
      await flush()
      key(input, 'ArrowDown')
      const highlighted = items.find((item) => item.hasAttribute('data-highlighted'))
      expect(highlighted).toBeDefined()
      expect(input.getAttribute('aria-activedescendant')).toBe(highlighted!.id)
    })

    it('selects the highlighted item with Enter and closes', async () => {
      const onValueChange = vi.fn()
      const instance = create('comboboxPrimitive', { onValueChange })
      const { input, items } = setup(instance)
      input.focus()
      key(input, 'ArrowDown')
      await flush()
      key(input, 'ArrowDown')
      const highlighted = items.findIndex((item) => item.hasAttribute('data-highlighted'))
      expect(highlighted).not.toBe(-1)
      key(input, 'Enter')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(['apple', 'banana'][highlighted])
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(instance.state.value).toBe(['apple', 'banana'][highlighted])
      expect(instance.state.open).toBe(false)
    })

    it('selects a clicked item and marks it selected', () => {
      const instance = create('comboboxPrimitive', { defaultOpen: true })
      const { items } = setup(instance)
      items[1].dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
      expect(instance.state.value).toBe('banana')
      expect(items[1].getAttribute('aria-selected')).toBe('true')
      expect(items[0].getAttribute('aria-selected')).toBe('false')
    })

    it('toggles values in multiple mode and keeps the list open', () => {
      const instance = create('comboboxPrimitive', { defaultOpen: true, multiple: true })
      const { items } = setup(instance)
      items[0].dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
      items[1].dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
      expect(instance.state.value).toEqual(['apple', 'banana'])
      items[0].dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
      expect(instance.state.value).toEqual(['banana'])
      expect(instance.state.open).toBe(true)
    })

    it('does not select a disabled item', () => {
      const onValueChange = vi.fn()
      const instance = create('comboboxPrimitive', { defaultOpen: true, onValueChange })
      const { list } = setup(instance, 'cb', [])
      const item = render(instance, 'item', {
        tag: 'div',
        props: { id: 'cb-x', value: 'x', disabled: true },
        container: () => list,
      }).element
      item.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
      expect(onValueChange).toHaveBeenCalledTimes(0)
      expect(instance.state.open).toBe(true)
    })

    it('typing opens the list and changes the input value', () => {
      const onInputValueChange = vi.fn()
      const instance = create('comboboxPrimitive', { onInputValueChange })
      const { input } = setup(instance)
      input.focus()
      type(input, 'ban')
      expect(onInputValueChange).toHaveBeenCalledTimes(1)
      expect(onInputValueChange.mock.calls[0][0]).toBe('ban')
      expect(instance.state.inputValue).toBe('ban')
      expect(instance.state.open).toBe(true)
    })

    it('filters the items prop by the query', () => {
      const instance = create('comboboxPrimitive', { items: ['apple', 'banana', 'cherry'] })
      const { input } = setup(instance, 'cb', [])
      input.focus()
      type(input, 'an')
      expect(instance.state.filteredItems).toEqual(['banana'])
    })
  })

  describe('Autocomplete', () => {
    it('writes a clicked item into its value', () => {
      const onValueChange = vi.fn()
      const instance = create('autocompletePrimitive', { defaultOpen: true, onValueChange })
      const { input, items } = setup(instance)
      expect(items[0].hasAttribute('aria-selected')).toBe(false)
      items[1].dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('banana')
      expect(instance.state.value).toBe('banana')
      expect(input.getAttribute('value')).toBe('banana')
    })

    it('names the input in the form', () => {
      const instance = create('autocompletePrimitive', { name: 'fruit' })
      const { input } = setup(instance)
      expect(input.getAttribute('name')).toBe('fruit')
    })
  })

  // The three options a component built on the combobox sets (MentionInput, BN-566).
  describe('options off by default', () => {
    describe('inputQuery: an input that does not own the value', () => {
      it('filters the list by the query, not by the text', () => {
        const items = ['apple', 'banana', 'cherry']
        const detached = create('autocompletePrimitive', {
          defaultOpen: true,
          items,
          value: 'hi @an',
          inputQuery: 'an',
        })
        expect(api(detached).derived().filteredItems).toEqual(['banana'])
        const owned = create('autocompletePrimitive', { defaultOpen: true, items, value: 'hi @an' })
        expect(api(owned).derived().filteredItems).toEqual([])
      })

      it('leaves the text alone when an item is pressed', () => {
        const onValueChange = vi.fn()
        const detached = create('autocompletePrimitive', {
          defaultOpen: true,
          value: 'hi @',
          inputQuery: '',
          onValueChange,
        })
        detachedInput(detached, 'hi @')
        click(setupList(detached)[1])
        expect(onValueChange).toHaveBeenCalledTimes(0)
      })

      it('writes the pressed item into the text it owns by default', () => {
        const onValueChange = vi.fn()
        const owned = create('autocompletePrimitive', {
          defaultOpen: true,
          value: 'hi @',
          onValueChange,
        })
        click(setupList(owned)[1])
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toBe('banana')
      })

      it('moves the highlight with the list keys the caller forwards', async () => {
        const instance = create('autocompletePrimitive', {
          defaultOpen: true,
          value: '@',
          inputQuery: '',
        })
        const textarea = detachedInput(instance, '@')
        const items = setupList(instance)
        await flush()
        expect(items.some((item) => item.hasAttribute('data-highlighted'))).toBe(false)
        const event = new KeyboardEvent('keydown', {
          bubbles: true,
          cancelable: true,
          key: 'ArrowDown',
        })
        api(instance).detachedInputEvent('keydown', event, textarea)
        expect(items[0].hasAttribute('data-highlighted')).toBe(true)
        expect(instance.state.activeDescendant).toBe('d-apple')
      })
    })

    describe('caretAnchor: the input character the popup anchors to', () => {
      it('anchors the open popup at the character, measured from the input', () => {
        const instance = create('autocompletePrimitive', {
          defaultOpen: true,
          value: 'ab @c',
          inputQuery: 'c',
          caretAnchor: 3,
        })
        const textarea = detachedInput(instance, 'ab @c')
        setupList(instance)
        const anchor = api(instance).store.select('anchor')
        expect(anchor).not.toBe(textarea)
        expect(anchor.contextElement).toBe(textarea)
        expect(typeof anchor.getBoundingClientRect().top).toBe('number')
      })

      it('anchors to the input by default', () => {
        const instance = create('autocompletePrimitive', {
          defaultOpen: true,
          value: 'ab @c',
          inputQuery: 'c',
        })
        const textarea = detachedInput(instance, 'ab @c')
        setupList(instance)
        expect(api(instance).store.select('anchor')).toBe(textarea)
      })
    })

    describe('onItemPress: an item press the caller handles', () => {
      it('calls it with the pressed value in place of selecting', () => {
        const onItemPress = vi.fn()
        const onValueChange = vi.fn()
        const instance = create('comboboxPrimitive', {
          defaultOpen: true,
          onItemPress,
          onValueChange,
        })
        click(setupList(instance)[1])
        expect(onItemPress).toHaveBeenCalledTimes(1)
        expect(onItemPress.mock.calls[0][0]).toBe('banana')
        expect(onItemPress.mock.calls[0][1].type).toBe('click')
        expect(onValueChange).toHaveBeenCalledTimes(0)
        expect(instance.state.value ?? null).toBe(null)
        expect(instance.state.open).toBe(true)
      })

      it('passes the key that pressed the highlighted item', async () => {
        const onItemPress = vi.fn()
        const instance = create('autocompletePrimitive', {
          defaultOpen: true,
          value: '@',
          inputQuery: '',
          onItemPress,
        })
        const textarea = detachedInput(instance, '@')
        setupList(instance)
        await flush()
        api(instance).detachedInputEvent(
          'keydown',
          new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowDown' }),
          textarea,
        )
        const enter = new KeyboardEvent('keydown', { key: 'Enter' })
        api(instance).clickHighlightedItem(enter)
        expect(onItemPress).toHaveBeenCalledTimes(1)
        expect(onItemPress.mock.calls[0][0]).toBe('apple')
        expect(onItemPress.mock.calls[0][1]).toBe(enter)
      })

      it('selects the pressed value by default', () => {
        const onValueChange = vi.fn()
        const instance = create('comboboxPrimitive', { defaultOpen: true, onValueChange })
        click(setupList(instance)[1])
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(instance.state.value).toBe('banana')
        expect(instance.state.open).toBe(false)
      })
    })
  })

  describe('prop: valueChangeAction', () => {
    const rejecting = (options: Record<string, unknown>) => {
      vi.stubGlobal('reportError', vi.fn())
      let reject!: (reason: unknown) => void
      const action = () => new Promise<void>((_, onReject) => (reject = onReject))
      const instance = create('comboboxPrimitive', {
        defaultOpen: true,
        valueChangeAction: action,
        ...options,
      })
      const items = setupList(instance)
      return { instance, items, reject: (reason: unknown) => reject(reason) }
    }

    it('puts back the free-form input text with the value when the action fails', async () => {
      const { instance, items, reject } = rejecting({
        defaultValue: 'apple',
        defaultInputValue: 'typed',
      })
      click(items[1])
      expect(instance.state.value).toBe('banana')

      reject(new Error('offline'))
      await flush()

      expect(instance.state.value).toBe('apple')
      expect(instance.state.inputValue).toBe('typed')
    })

    it('leaves a controlled input text to its owner when the action fails', async () => {
      const { instance, items, reject } = rejecting({ defaultValue: 'apple', inputValue: 'typed' })
      click(items[1])

      reject(new Error('offline'))
      await flush()

      expect(instance.state.value).toBe('apple')
      expect(instance.state.inputValue).toBe('typed')
    })
  })
})
