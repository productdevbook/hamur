// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadMenu() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const menu = await import('../../src/menu')
  return { ...k, kernel, ...menu }
}

const key = (element: Element, value: string) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }),
  )

describe('Menu through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadMenu>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadMenu()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('shares both primitive identities with the provider entry', async () => {
    const base = await import('../../src/menu-base')
    expect(base.menuPrimitive).toBe(s.menuPrimitive)
    expect(base.contextMenuPrimitive).toBe(s.contextMenuPrimitive)
  })

  const create = (options: Record<string, unknown> = {}, primitive = s.menuPrimitive) => {
    const instance = s.kernel.createInstance(primitive, { host: s.testHost.host(), options })
    instance.hydrated()
    return instance
  }
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const popups = new Map<unknown, HTMLElement>()
  const popupParts = (instance: ReturnType<typeof create>, id = 'popup') => {
    const portal = render(instance, 'portal', { tag: 'div' }).element
    const positioner = render(instance, 'positioner', { tag: 'div' }).element
    const popup = render(instance, 'popup', { tag: 'div', props: { id } }).element
    positioner.append(popup)
    portal.append(positioner)
    popups.set(instance, popup)
    return popup
  }
  // `mount` appends to the body; a part of the popup's content moves into it, as a renderer nests it.
  const inside = (instance: ReturnType<typeof create>, element: HTMLElement) => {
    popups.get(instance)?.append(element)
    return element
  }
  const part = (
    instance: ReturnType<typeof create>,
    slot: string,
    props: Record<string, unknown>,
    tag = 'div',
  ) => inside(instance, render(instance, slot, { tag, props }).element)
  const items = (instance: ReturnType<typeof create>, labels: string[], slot = 'item') =>
    labels.map((label) => {
      const element = part(instance, slot, { key: label, label })
      element.textContent = label
      return element
    })
  const setup = (options: Record<string, unknown> = {}) => {
    const instance = create(options)
    const trigger = render(instance, 'trigger', {
      tag: 'button',
      props: { id: 'trigger', key: 'trigger' },
    }).element
    const popup = popupParts(instance)
    const list = items(instance, ['Apple', 'Banana', 'Cherry'])
    return { instance, trigger, popup, list }
  }

  describe('asleep', () => {
    it('adds no document listener for 100 closed menus, and the first press opens one', () => {
      const added = vi.spyOn(document, 'addEventListener')
      const instances = Array.from({ length: 100 }, () => create())
      const buttons = instances.map(
        (instance, index) =>
          render(instance, 'trigger', {
            tag: 'button',
            props: { id: `trigger-${index}`, key: `trigger-${index}` },
          }).element,
      )
      for (const instance of instances) popupParts(instance)
      expect(added).toHaveBeenCalledTimes(0)
      expect(instances.some((instance) => instance.awake)).toBe(false)

      buttons[7].click()
      expect(instances[7].awake).toBe(true)
      expect(instances[7].state.open).toBe(true)
      expect(buttons[7].getAttribute('aria-expanded')).toBe('true')
      expect(instances.filter((instance) => instance.awake)).toHaveLength(1)
    })

    it('adds no document listener for 100 closed context menus, and a right click opens one', () => {
      const added = vi.spyOn(document, 'addEventListener')
      const instances = Array.from({ length: 100 }, () => create({}, s.contextMenuPrimitive))
      const areas = instances.map((instance) => render(instance, 'trigger', { tag: 'div' }).element)
      for (const instance of instances) popupParts(instance)
      expect(added).toHaveBeenCalledTimes(0)

      areas[3].dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 40,
          clientY: 30,
        }),
      )
      expect(instances[3].state.open).toBe(true)
      expect(areas[3].hasAttribute('data-popup-open')).toBe(true)
      expect(instances.filter((instance) => instance.awake)).toHaveLength(1)
    })
  })

  describe('the list on the listbox engine', () => {
    it('opens from ArrowDown on its first item and moves the highlight with the arrows', async () => {
      const { trigger, list } = setup()
      trigger.focus()
      key(trigger, 'ArrowDown')
      await vi.waitFor(() => expect(document.activeElement).toBe(list[0]))
      await vi.waitFor(() => expect(list[0].hasAttribute('data-highlighted')).toBe(true))
      expect(list[0].getAttribute('tabindex')).toBe('0')

      key(list[0], 'ArrowDown')
      expect(document.activeElement).toBe(list[1])
      expect(list[1].hasAttribute('data-highlighted')).toBe(true)
      expect(list[0].hasAttribute('data-highlighted')).toBe(false)

      key(list[1], 'End')
      expect(document.activeElement).toBe(list[2])
      key(list[2], 'ArrowDown')
      expect(document.activeElement).toBe(list[0])
    })

    it('opens from ArrowUp on its last item', async () => {
      const { trigger, list } = setup()
      trigger.focus()
      key(trigger, 'ArrowUp')
      await vi.waitFor(() => expect(document.activeElement).toBe(list[2]))
    })

    it('highlights the item whose label is typed', async () => {
      const { trigger, list } = setup()
      key(trigger, 'ArrowDown')
      await vi.waitFor(() => expect(document.activeElement).toBe(list[0]))
      key(list[0], 'c')
      expect(document.activeElement).toBe(list[2])
    })

    it('reports the highlighted item with its reason and label', async () => {
      const onItemHighlighted = vi.fn()
      const { trigger, list } = setup({ onItemHighlighted })
      key(trigger, 'ArrowDown')
      await vi.waitFor(() => expect(document.activeElement).toBe(list[0]))
      onItemHighlighted.mockClear()
      key(list[0], 'ArrowDown')
      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
      expect(onItemHighlighted.mock.calls[0][0]).toBe(list[1])
      expect(onItemHighlighted.mock.calls[0][1].reason).toBe('keyboard')
      expect(onItemHighlighted.mock.calls[0][1].label).toBe('Banana')
    })
  })

  describe('items', () => {
    it('closes the menu when an item is pressed', () => {
      const { instance, trigger, list } = setup()
      trigger.click()
      expect(instance.state.open).toBe(true)
      list[1].click()
      expect(instance.state.open).toBe(false)
    })

    const withTrigger = () => {
      const instance = create()
      const trigger = render(instance, 'trigger', {
        tag: 'button',
        props: { id: 'trigger', key: 'trigger' },
      }).element
      popupParts(instance)
      return { instance, trigger }
    }

    it('leaves the trigger tab stop to the composite it sits in', () => {
      const alone = withTrigger().trigger
      expect(alone.getAttribute('tabindex')).toBe('0')
      const instance = create()
      const inComposite = render(instance, 'trigger', {
        tag: 'button',
        props: { id: 'in-composite', key: 'in-composite', keyboardEventRelay: () => {} },
      }).element
      expect(inComposite.hasAttribute('tabindex')).toBe(false)
    })

    it('keeps the menu open when a disabled item is pressed', () => {
      const { instance, trigger } = withTrigger()
      const item = part(instance, 'item', { key: 'off', disabled: true })
      trigger.click()
      expect(item.getAttribute('aria-disabled')).toBe('true')
      item.click()
      expect(instance.state.open).toBe(true)
    })

    it('toggles a checkbox item and keeps the menu open', () => {
      const { instance, trigger } = withTrigger()
      const onCheckedChange = vi.fn()
      const item = part(instance, 'checkboxItem', { key: 'bold', onCheckedChange })
      const indicator = render(instance, 'checkboxItemIndicator', {
        tag: 'span',
        props: { item: 'bold' },
      }).element
      trigger.click()
      expect(item.getAttribute('aria-checked')).toBe('false')
      expect(indicator.isConnected).toBe(false)
      item.click()
      expect(item.getAttribute('aria-checked')).toBe('true')
      expect(item.hasAttribute('data-checked')).toBe(true)
      expect(indicator.isConnected).toBe(true)
      expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())
      expect(instance.state.open).toBe(true)
    })

    it('checks one radio item of a group', () => {
      const { instance, trigger } = withTrigger()
      const onValueChange = vi.fn()
      part(instance, 'radioGroup', { key: 'size', defaultValue: 's', onValueChange })
      const small = part(instance, 'radioItem', { key: 'small', group: 'size', value: 's' })
      const large = part(instance, 'radioItem', { key: 'large', group: 'size', value: 'l' })
      trigger.click()
      expect(small.getAttribute('aria-checked')).toBe('true')
      expect(large.getAttribute('aria-checked')).toBe('false')
      large.click()
      expect(onValueChange).toHaveBeenCalledWith('l', expect.anything())
      expect(small.getAttribute('aria-checked')).toBe('false')
      expect(large.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('dismissal', () => {
    it('closes on Escape inside the popup', async () => {
      const { instance, trigger, list } = setup()
      key(trigger, 'ArrowDown')
      await vi.waitFor(() => expect(document.activeElement).toBe(list[0]))
      key(list[0], 'Escape')
      expect(instance.state.open).toBe(false)
    })
  })

  describe('submenus', () => {
    it('opens a submenu from ArrowRight on its first item, and ArrowLeft returns', async () => {
      const { instance, trigger } = setup()
      const child = create({
        renderer: {
          flushSync: (fn: () => void) => fn(),
          parent: { type: 'menu', runtime: instance.api },
        },
      })
      const submenuTrigger = inside(
        instance,
        render(child, 'submenuTrigger', {
          tag: 'div',
          props: { id: 'more', key: 'more', label: 'More' },
        }).element,
      )
      submenuTrigger.textContent = 'More'
      popupParts(child, 'child-popup')
      const nested = items(child, ['Copy', 'Paste'])

      key(trigger, 'ArrowDown')
      await vi.waitFor(() => expect(instance.state.open).toBe(true))
      submenuTrigger.focus()
      expect(submenuTrigger.hasAttribute('data-highlighted')).toBe(true)

      key(submenuTrigger, 'ArrowRight')
      expect(child.state.open).toBe(true)
      expect(submenuTrigger.getAttribute('aria-expanded')).toBe('true')
      await vi.waitFor(() => expect(document.activeElement).toBe(nested[0]))

      key(nested[0], 'ArrowLeft')
      expect(child.state.open).toBe(false)
      expect(instance.state.open).toBe(true)
      expect(document.activeElement).toBe(submenuTrigger)
    })
  })

  describe('filtering', () => {
    const type = (input: HTMLInputElement, value: string) => {
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const filterable = (
      filter: Record<string, unknown> = {},
      labels = ['Apple', 'Banana', 'Cherry'],
      extra: Record<string, unknown> = {},
    ) => {
      const instance = create({ filter, ...extra })
      const trigger = render(instance, 'trigger', {
        tag: 'button',
        props: { id: 'trigger', key: 'trigger' },
      }).element
      const popup = popupParts(instance)
      const input = render(instance, 'input', {
        tag: 'input',
        props: { id: 'filter-input' },
        container: () => popup,
      }).element as HTMLInputElement
      const list = render(instance, 'list', {
        tag: 'div',
        props: { id: 'filter-list' },
        container: () => popup,
      }).element
      const entries = labels.map((label) => {
        const element = render(instance, 'item', {
          tag: 'div',
          props: { key: label, label },
          container: () => list,
        }).element
        element.textContent = label
        return element
      })
      return { instance, trigger, popup, input, list, items: entries }
    }

    it('hides the items the query does not match, and shows Empty when none do', async () => {
      vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
      const { instance, trigger, input, items: entries, popup } = filterable()
      const empty = render(instance, 'empty', { tag: 'div', container: () => popup }).element
      trigger.click()
      expect(empty.isConnected).toBe(false)
      expect(entries.every((item) => item.isConnected)).toBe(true)

      type(input, 'an')
      expect(entries.map((item) => item.isConnected)).toEqual([false, true, false])
      expect(empty.isConnected).toBe(false)

      type(input, 'zz')
      expect(entries.some((item) => item.isConnected)).toBe(false)
      await vi.waitFor(() => expect(empty.isConnected).toBe(true))
      expect(empty.getAttribute('role')).toBe('status')

      type(input, '')
      expect(entries.every((item) => item.isConnected)).toBe(true)
      expect(empty.isConnected).toBe(false)
    })

    it('navigates the list from the input with aria-activedescendant', () => {
      const { trigger, input, items: entries, popup } = filterable()
      trigger.click()
      expect(popup.getAttribute('role')).toBe('dialog')
      expect(input.getAttribute('role')).toBe('searchbox')
      expect(input.getAttribute('aria-controls')).toBe('filter-list')
      input.focus()

      key(input, 'ArrowDown')
      expect(document.activeElement).toBe(input)
      expect(entries[0].hasAttribute('data-highlighted')).toBe(true)
      expect(entries[0].getAttribute('tabindex')).toBe('-1')
      expect(input.getAttribute('aria-activedescendant')).toBe(entries[0].id)

      key(input, 'ArrowDown')
      expect(entries[1].hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(entries[1].id)
    })

    it('escapes back to the input past the last item before wrapping', () => {
      const { trigger, input, items: entries } = filterable()
      trigger.click()
      input.focus()
      key(input, 'ArrowUp')
      expect(entries[2].hasAttribute('data-highlighted')).toBe(true)

      key(input, 'ArrowDown')
      expect(entries.some((item) => item.hasAttribute('data-highlighted'))).toBe(false)
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)

      key(input, 'ArrowDown')
      expect(entries[0].hasAttribute('data-highlighted')).toBe(true)
    })

    it('highlights the first match as the query changes with autoHighlight', () => {
      const { trigger, input, items: entries } = filterable({ autoHighlight: true })
      trigger.click()
      input.focus()
      type(input, 'ch')
      expect(entries[2].hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(entries[2].id)
    })

    it('activates the highlighted item on Enter', () => {
      const { instance, trigger, input } = filterable()
      trigger.click()
      input.focus()
      key(input, 'ArrowDown')
      key(input, 'Enter')
      expect(instance.state.open).toBe(false)
    })

    it('reports a query change, and a canceled one keeps the controlled value', () => {
      const onValueChange = vi.fn((_: string, details: { cancel(): void }) => details.cancel())
      const { trigger, input, items: entries } = filterable({ value: '', onValueChange })
      trigger.click()
      type(input, 'b')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('b')
      expect((onValueChange.mock.calls[0][1] as unknown as { reason: string }).reason).toBe(
        'input-change',
      )
      expect(input.value).toBe('')
      expect(entries.every((item) => item.isConnected)).toBe(true)
    })

    it('clears the query from Clear and returns focus to the input', () => {
      vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
      const onValueChange = vi.fn()
      const {
        instance,
        trigger,
        input,
        items: entries,
        popup,
      } = filterable({
        defaultValue: 'ban',
        onValueChange,
      })
      const clear = render(instance, 'clear', { tag: 'button', container: () => popup }).element
      trigger.click()
      expect(clear.isConnected).toBe(true)
      expect(entries.map((item) => item.isConnected)).toEqual([false, true, false])

      clear.click()
      expect(onValueChange).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ reason: 'clear-press' }),
      )
      expect(input.value).toBe('')
      expect(clear.isConnected).toBe(false)
      expect(entries.every((item) => item.isConnected)).toBe(true)
      expect(document.activeElement).toBe(input)
    })

    it('hides a group whose items the query filters out', () => {
      const instance = create({ filter: {} })
      const trigger = render(instance, 'trigger', {
        tag: 'button',
        props: { id: 'trigger', key: 'trigger' },
      }).element
      const popup = popupParts(instance)
      const input = render(instance, 'input', { tag: 'input', container: () => popup })
        .element as HTMLInputElement
      const fruits = render(instance, 'group', {
        tag: 'div',
        props: { key: 'fruits' },
        container: () => popup,
      }).element
      const vegetables = render(instance, 'group', {
        tag: 'div',
        props: { key: 'vegetables' },
        container: () => popup,
      }).element
      const add = (group: HTMLElement, key: string, label: string) =>
        render(instance, 'item', {
          tag: 'div',
          props: { key, label, filterGroup: key === 'carrot' ? 'vegetables' : 'fruits' },
          container: () => group,
        }).element
      add(fruits, 'apple', 'Apple')
      add(fruits, 'pear', 'Pear')
      add(vegetables, 'carrot', 'Carrot')
      trigger.click()
      expect(fruits.hasAttribute('hidden')).toBe(false)

      type(input, 'carr')
      expect(fruits.hasAttribute('hidden')).toBe(true)
      expect(vegetables.hasAttribute('hidden')).toBe(false)
    })

    it('gives the trigger dialog semantics and hands the arrows to the input while open', () => {
      const { trigger, input, items: entries } = filterable()
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
      trigger.click()
      trigger.focus()
      key(trigger, 'ArrowDown')
      expect(document.activeElement).toBe(input)
      expect(entries[0].hasAttribute('data-highlighted')).toBe(true)
    })

    it('enters a filterable submenu from the parent input and returns with ArrowLeft', async () => {
      const { instance, trigger, input, list } = filterable()
      const child = create({
        filter: {},
        renderer: {
          flushSync: (fn: () => void) => fn(),
          parent: { type: 'menu', runtime: instance.api },
        },
      })
      const submenuTrigger = render(child, 'submenuTrigger', {
        tag: 'div',
        props: { id: 'more', key: 'more', label: 'More' },
        container: () => list,
      }).element
      submenuTrigger.textContent = 'More'
      expect(submenuTrigger.getAttribute('aria-haspopup')).toBe('dialog')
      expect(submenuTrigger.getAttribute('tabindex')).toBe('-1')
      const childPopup = popupParts(child, 'child-popup')
      const childInput = render(child, 'input', {
        tag: 'input',
        props: { id: 'child-input' },
        container: () => childPopup,
      }).element as HTMLInputElement
      render(child, 'item', {
        tag: 'div',
        props: { key: 'copy', label: 'Copy' },
        container: () => childPopup,
      })

      trigger.click()
      input.focus()
      key(input, 'ArrowUp')
      expect(submenuTrigger.hasAttribute('data-highlighted')).toBe(true)

      key(input, 'ArrowRight')
      expect(child.state.open).toBe(true)
      await vi.waitFor(() => expect(document.activeElement).toBe(childInput))

      key(childInput, 'ArrowLeft')
      expect(child.state.open).toBe(false)
      expect(instance.state.open).toBe(true)
      expect(document.activeElement).toBe(input)
      expect(submenuTrigger.hasAttribute('data-highlighted')).toBe(true)
    })

    it('hands focus and the highlight back to a filterable parent from a plain submenu', async () => {
      const { instance, trigger, input, list } = filterable()
      const child = create({
        renderer: {
          flushSync: (fn: () => void) => fn(),
          parent: { type: 'menu', runtime: instance.api },
        },
      })
      const submenuTrigger = render(child, 'submenuTrigger', {
        tag: 'div',
        props: { id: 'more', key: 'more', label: 'More' },
        container: () => list,
      }).element
      submenuTrigger.textContent = 'More'
      expect(submenuTrigger.getAttribute('aria-haspopup')).toBe('menu')
      const childPopup = popupParts(child, 'child-popup')
      const copy = render(child, 'item', {
        tag: 'div',
        props: { key: 'copy', label: 'Copy' },
        container: () => childPopup,
      }).element

      trigger.click()
      input.focus()
      key(input, 'ArrowUp')
      key(input, 'ArrowRight')
      expect(child.state.open).toBe(true)
      await vi.waitFor(() => expect(document.activeElement).toBe(copy))
      // Real focus in the submenu leaves the parent with no highlighted item, as upstream.
      expect(submenuTrigger.hasAttribute('data-highlighted')).toBe(false)

      key(copy, 'ArrowLeft')
      expect(child.state.open).toBe(false)
      expect(document.activeElement).toBe(input)
      await vi.waitFor(() => expect(input.getAttribute('aria-activedescendant')).toBe('more'))
      expect(submenuTrigger.hasAttribute('data-highlighted')).toBe(true)
    })

    it('hides a submenu trigger the parent query filters out, and shows it again', () => {
      const { instance, trigger, input, list } = filterable()
      const child = create({
        renderer: {
          flushSync: (fn: () => void) => fn(),
          parent: { type: 'menu', runtime: instance.api },
        },
      })
      const submenuTrigger = render(child, 'submenuTrigger', {
        tag: 'div',
        props: { id: 'more', key: 'more', label: 'More' },
        container: () => list,
      }).element
      popupParts(child, 'child-popup')
      trigger.click()
      type(input, 'app')
      expect(submenuTrigger.isConnected).toBe(false)
      type(input, 'mo')
      expect(submenuTrigger.isConnected).toBe(true)
    })
  })

  describe('a long press on the ContextMenu area', () => {
    const pointer = (type: string, target: EventTarget, init: PointerEventInit = {}) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          clientX: 100,
          clientY: 100,
          ...init,
        }),
      )
    const contextMenu = (target: EventTarget, pointerType = 'touch') => {
      const event = new PointerEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        pointerType,
        clientX: 100,
        clientY: 100,
      })
      target.dispatchEvent(event)
      return event
    }
    const press = (target: EventTarget, type = 'mousedown') =>
      target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }))
    const setupArea = (options: Record<string, unknown> = {}) => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      const onOpenChange = vi.fn()
      const instance = create({ onOpenChange, ...options }, s.contextMenuPrimitive)
      const part = render(instance, 'trigger', { tag: 'div' })
      popupParts(instance)
      return { instance, area: part.element, unmount: part.unmount, onOpenChange }
    }
    const settle = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms)
    }
    afterEach(() => {
      vi.useRealTimers()
    })

    it.each([{ pointerType: 'touch' }, { pointerType: 'pen' }])(
      'opens once for a $pointerType, and marks the area while it is pending',
      async ({ pointerType }) => {
        const { instance, area, onOpenChange } = setupArea()
        expect(area.hasAttribute('data-pressing')).toBe(false)
        pointer('pointerdown', area, { pointerType })
        expect(area.getAttribute('data-pressing')).toBe('')
        await settle(499)
        expect(instance.state.open).toBe(false)
        await settle(1)
        expect(instance.state.open).toBe(true)
        expect(area.hasAttribute('data-pressing')).toBe(false)
        expect(contextMenu(area, pointerType).defaultPrevented).toBe(true)
        await settle(1000)
        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
        expect(onOpenChange.mock.calls[0][1].event.type).toBe('pointerdown')
      },
    )

    it('opens once when the platform menu comes before the delay', async () => {
      const { instance, area, onOpenChange } = setupArea()
      pointer('pointerdown', area)
      await settle(300)
      expect(contextMenu(area).defaultPrevented).toBe(true)
      expect(instance.state.open).toBe(true)
      await settle(1000)
      press(document.body, 'mouseup')
      expect(instance.state.open).toBe(true)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].event.type).toBe('contextmenu')
    })

    it.each([
      {
        name: 'a move past the threshold',
        act: (area: Element) => pointer('pointermove', area, { clientX: 120 }),
      },
      { name: 'the release', act: (area: Element) => pointer('pointerup', area) },
      { name: 'a scroll', act: () => document.dispatchEvent(new Event('scroll')) },
      {
        name: 'a second pointer',
        act: () => pointer('pointerdown', document.body, { pointerId: 2, isPrimary: false }),
      },
    ])('does not open after $name', async ({ act }) => {
      const { instance, area, onOpenChange } = setupArea()
      pointer('pointerdown', area)
      act(area)
      expect(area.hasAttribute('data-pressing')).toBe(false)
      await settle(1000)
      expect(onOpenChange).toHaveBeenCalledTimes(0)
      expect(instance.state.open).toBe(false)
    })

    it('leaves a mouse to the right click', async () => {
      const { instance, area } = setupArea()
      pointer('pointerdown', area, { pointerType: 'mouse' })
      await settle(1000)
      expect(instance.state.open).toBe(false)
      contextMenu(area, 'mouse')
      expect(instance.state.open).toBe(true)
      await settle(500)
      press(document.body, 'mouseup')
      expect(instance.state.open).toBe(false)
    })

    it('keeps the menu while the finger stays down, and for a moment after', async () => {
      const { instance, area } = setupArea()
      pointer('pointerdown', area)
      await settle(500)
      expect(instance.state.open).toBe(true)
      await settle(3000)
      press(document.body)
      expect(instance.state.open).toBe(true)
      pointer('pointerup', area)
      press(document.body)
      expect(instance.state.open).toBe(true)
      await settle(500)
      press(document.body)
      expect(instance.state.open).toBe(false)
    })

    it('keeps the menu the platform opened while the finger stays down', async () => {
      const { instance, area } = setupArea()
      pointer('pointerdown', area)
      await settle(300)
      contextMenu(area)
      await settle(3000)
      press(document.body)
      expect(instance.state.open).toBe(true)
      pointer('pointerup', area)
      await settle(500)
      press(document.body)
      expect(instance.state.open).toBe(false)
    })

    it('closes on an outside press at once after a right click', async () => {
      const { instance, area } = setupArea()
      contextMenu(area, 'mouse')
      expect(instance.state.open).toBe(true)
      press(document.body)
      expect(instance.state.open).toBe(false)
    })

    it('swallows the click that follows, not the next one', async () => {
      const { area } = setupArea()
      const button = document.createElement('button')
      const onClick = vi.fn()
      button.addEventListener('click', onClick)
      area.append(button)
      const click = () =>
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      pointer('pointerdown', button)
      await settle(500)
      pointer('pointerup', button)
      click()
      expect(onClick).toHaveBeenCalledTimes(0)
      click()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('opens only the inner menu of nested areas', async () => {
      const outer = setupArea()
      const inner = setupArea()
      outer.area.append(inner.area)
      pointer('pointerdown', inner.area)
      expect(outer.area.hasAttribute('data-pressing')).toBe(false)
      await settle(500)
      expect(inner.instance.state.open).toBe(true)
      expect(outer.instance.state.open).toBe(false)
    })

    it('does nothing while disabled, and stops a press when it becomes disabled', async () => {
      const disabled = setupArea({ disabled: true })
      pointer('pointerdown', disabled.area)
      expect(disabled.area.hasAttribute('data-pressing')).toBe(false)
      await settle(500)
      expect(disabled.onOpenChange).toHaveBeenCalledTimes(0)
      expect(contextMenu(disabled.area).defaultPrevented).toBe(false)

      const { instance, area, onOpenChange } = setupArea()
      pointer('pointerdown', area)
      expect(area.hasAttribute('data-pressing')).toBe(true)
      instance.update({ onOpenChange, disabled: true } as never)
      await settle(0)
      expect(area.hasAttribute('data-pressing')).toBe(false)
      await settle(500)
      expect(onOpenChange).toHaveBeenCalledTimes(0)
    })

    it('stops a press when the area goes away', async () => {
      const { instance, area, unmount, onOpenChange } = setupArea()
      pointer('pointerdown', area)
      expect((instance.state as { pressing?: boolean }).pressing).toBe(true)
      unmount()
      expect((instance.state as { pressing?: boolean }).pressing).toBe(false)
      await settle(500)
      expect(onOpenChange).toHaveBeenCalledTimes(0)
    })
  })
})
