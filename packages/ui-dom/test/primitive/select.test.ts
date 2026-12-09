// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadSelect() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { selectPrimitive } = await import('../../src/select')
  return { ...k, kernel, selectPrimitive }
}

function press(element: Element) {
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
}

describe('Select through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadSelect>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSelect()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.selectPrimitive, { host: s.testHost.host(), options })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const setup = (instance: ReturnType<typeof create>, id = 'trigger') => {
    const trigger = render(instance, 'trigger', { tag: 'button', props: { id, key: id } }).element
    render(instance, 'portal', { tag: 'div' })
    const positioner = render(instance, 'positioner', { tag: 'div' }).element
    const popup = render(instance, 'popup', { tag: 'div', props: { id: `${id}-popup` } }).element
    positioner.append(popup)
    return { trigger, popup }
  }

  describe('asleep', () => {
    it('adds no document listener for 100 closed selects, and the first press opens one', () => {
      const added = vi.spyOn(document, 'addEventListener')
      const instances = Array.from({ length: 100 }, () => create())
      const triggers = instances.map((instance, index) => setup(instance, `t-${index}`).trigger)
      expect(added).toHaveBeenCalledTimes(0)
      expect(instances.some((instance) => instance.awake)).toBe(false)

      press(triggers[7])
      expect(instances[7].awake).toBe(true)
      expect(instances[7].state.open).toBe(true)
      expect(triggers[7].getAttribute('aria-expanded')).toBe('true')
      expect(instances.filter((instance) => instance.awake)).toHaveLength(1)
    })
  })

  describe('trigger', () => {
    it('is a combobox that controls the listbox popup while open', () => {
      const { trigger } = setup(create())
      expect(trigger.getAttribute('role')).toBe('combobox')
      expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.hasAttribute('aria-controls')).toBe(false)
      press(trigger)
      expect(trigger.getAttribute('aria-controls')).toBe('trigger-popup')
    })

    it('does not open while disabled', () => {
      const instance = create({ disabled: true })
      const { trigger } = setup(instance)
      press(trigger)
      expect(instance.state.open).toBe(false)
    })
  })

  describe('items', () => {
    it('selects the pressed item and closes', () => {
      const onValueChange = vi.fn()
      const instance = create({ onValueChange })
      const { trigger, popup } = setup(instance)
      press(trigger)
      const item = render(instance, 'item', { tag: 'div', props: { key: 'b', value: 'b' } })
      popup.append(item.element)
      item.element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      item.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('b')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(instance.state.open).toBe(false)
      expect(item.element.getAttribute('aria-selected')).toBe('true')
    })

    it('does not select a click that did not start on the item', () => {
      const onValueChange = vi.fn()
      const instance = create({ onValueChange })
      const { trigger, popup } = setup(instance)
      press(trigger)
      const item = render(instance, 'item', { tag: 'div', props: { key: 'b', value: 'b' } })
      popup.append(item.element)
      item.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(instance.state.open).toBe(true)
    })

    it('keeps a multiple select open and toggles the value', () => {
      const instance = create({ multiple: true, defaultValue: ['a'] })
      const { trigger, popup } = setup(instance)
      press(trigger)
      const item = render(instance, 'item', { tag: 'div', props: { key: 'b', value: 'b' } })
      popup.append(item.element)
      item.element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      item.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      expect(instance.state.value).toEqual(['a', 'b'])
      expect(instance.state.open).toBe(true)
    })
  })

  describe('hidden input', () => {
    it('serializes the value and names it only when single', () => {
      const single = create({ name: 'fruit', defaultValue: 'apple' })
      const input = render(single, 'input', { tag: 'input' }).element
      expect(input.getAttribute('name')).toBe('fruit')
      expect(input.getAttribute('value')).toBe('apple')
      const multiple = create({ name: 'fruit', multiple: true, defaultValue: ['a'] })
      const other = render(multiple, 'input', { tag: 'input', props: { id: 'other' } }).element
      expect(other.hasAttribute('name')).toBe(false)
    })
  })
})
