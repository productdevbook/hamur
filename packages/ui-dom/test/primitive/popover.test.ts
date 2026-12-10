// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadPopover() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { popoverPrimitive } = await import('../../src/popover')
  return { ...k, kernel, popoverPrimitive }
}

describe('Popover through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadPopover>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadPopover()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.popoverPrimitive, { host: s.testHost.host(), options })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const trigger = (instance: ReturnType<typeof create>, id = 'trigger') =>
    render(instance, 'trigger', { tag: 'button', props: { id, key: id } }).element

  describe('id references', () => {
    const setup = (title?: Record<string, unknown>) => {
      const instance = create()
      const button = trigger(instance)
      render(instance, 'portal')
      render(instance, 'positioner')
      const popup = render(instance, 'popup', { props: { id: 'popup' } })
      if (title) render(instance, 'title', { tag: 'h2', props: title })
      render(instance, 'description', { tag: 'p', props: { id: 'description' } })
      return { instance, button, popup }
    }

    it('names the popup from the trigger only while the popup is open', () => {
      const { button } = setup()
      expect(button.hasAttribute('aria-controls')).toBe(false)
      button.click()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(button.getAttribute('aria-controls')).toBe('popup')
      button.click()
      expect(button.hasAttribute('aria-controls')).toBe(false)
    })

    it('labels the popup by the title and describes it by the description', () => {
      const { button, popup } = setup({})
      button.click()
      expect(popup.element.getAttribute('aria-labelledby')).toBe('title-generated')
      expect(popup.element.getAttribute('aria-describedby')).toBe('description')
    })

    it("names the author's id on the title", () => {
      const { button, popup } = setup({ id: 'author-title' })
      button.click()
      expect(popup.element.getAttribute('aria-labelledby')).toBe('author-title')
    })

    it('leaves aria-labelledby out without a title', () => {
      const { button, popup } = setup()
      button.click()
      expect(popup.element.isConnected).toBe(true)
      expect(popup.element.hasAttribute('aria-labelledby')).toBe(false)
    })
  })

  describe('aria-modal', () => {
    const open = (modal: unknown, close: boolean) => {
      const instance = create({ modal })
      const button = trigger(instance)
      const portal = render(instance, 'portal', { tag: 'div' }).element
      const positioner = render(instance, 'positioner', { tag: 'div', container: () => portal })
      const popup = render(instance, 'popup', {
        tag: 'div',
        container: () => positioner.element,
      }).element
      if (close) render(instance, 'close', { tag: 'button', container: () => popup })
      button.click()
      return popup
    }

    it('is true on a modal popover that renders a Close', () => {
      const popup = open(true, true)
      expect(popup.isConnected).toBe(true)
      expect(popup.getAttribute('aria-modal')).toBe('true')
    })

    it.each([
      { name: 'a modal popover without a Close', modal: true, close: false },
      { name: "a 'trap-focus' popover", modal: 'trap-focus', close: true },
      { name: 'a non-modal popover', modal: false, close: true },
    ])('is absent on $name', ({ modal, close }) => {
      const popup = open(modal, close)
      expect(popup.isConnected).toBe(true)
      expect(popup.hasAttribute('aria-modal')).toBe(false)
    })
  })

  describe('asleep', () => {
    it('adds no document listener for 100 closed popovers, and the first press opens one', () => {
      const added = vi.spyOn(document, 'addEventListener')
      const instances = Array.from({ length: 100 }, () => create())
      const buttons = instances.map((instance, index) => trigger(instance, `trigger-${index}`))
      for (const instance of instances) {
        render(instance, 'portal')
        render(instance, 'positioner')
        render(instance, 'popup')
      }
      expect(added).toHaveBeenCalledTimes(0)
      expect(instances.some((instance) => instance.awake)).toBe(false)

      buttons[7].click()
      expect(instances[7].awake).toBe(true)
      expect(instances[7].state.open).toBe(true)
      expect(buttons[7].getAttribute('aria-expanded')).toBe('true')
      expect(instances.filter((instance) => instance.awake)).toHaveLength(1)
    })
  })
})
