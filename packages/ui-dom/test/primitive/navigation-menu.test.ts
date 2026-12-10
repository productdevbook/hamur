// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadNavigationMenu() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const navigationMenu = await import('../../src/navigation-menu')
  return { ...k, kernel, ...navigationMenu }
}

const key = (element: Element, value: string) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }),
  )

describe('NavigationMenu through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadNavigationMenu>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadNavigationMenu()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  const create = (options: Record<string, unknown> = {}) => {
    const instance = s.kernel.createInstance(s.navigationMenuPrimitive, {
      host: s.testHost.host(),
      options,
    })
    instance.hydrated()
    return instance
  }
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const setup = (options: Record<string, unknown> = {}, items = ['one', 'two']) => {
    const instance = create(options)
    const root = render(instance, 'root', { tag: 'nav' }).element
    const list = render(instance, 'list', { tag: 'ul', container: () => root }).element
    const triggers = items.map(
      (item) =>
        render(instance, 'trigger', {
          tag: 'button',
          props: { id: `trigger-${item}`, key: item },
          container: () => list,
        }).element,
    )
    const portal = render(instance, 'portal', { tag: 'div' }).element
    const positioner = render(instance, 'positioner', {
      tag: 'div',
      container: () => portal,
    }).element
    const popup = render(instance, 'popup', {
      tag: 'nav',
      props: { id: 'popup' },
      container: () => positioner,
    }).element
    const viewport = render(instance, 'viewport', {
      tag: 'div',
      props: { id: 'viewport' },
      container: () => popup,
    }).element
    return { instance, root, list, triggers, portal, positioner, popup, viewport }
  }

  describe('asleep', () => {
    it('adds no document listener for 100 closed menus, and the first press opens one', () => {
      const added = vi.spyOn(document, 'addEventListener')
      const menus = Array.from({ length: 100 }, () => setup())
      expect(added).toHaveBeenCalledTimes(0)
      expect(menus.some(({ instance }) => instance.awake)).toBe(false)

      menus[7].triggers[1].click()
      expect(menus[7].instance.awake).toBe(true)
      expect(menus[7].instance.state.value.value).toBe('two')
      expect(menus[7].triggers[1].getAttribute('aria-expanded')).toBe('true')
      expect(menus.filter(({ instance }) => instance.awake)).toHaveLength(1)
    })
  })

  it('opens the hovered item after the delay and reports the value', () => {
    vi.useFakeTimers()
    const onValueChange = vi.fn()
    const { instance, triggers } = setup({ onValueChange })
    triggers[0].dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    triggers[0].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    expect(instance.state.open).toBe(false)
    vi.advanceTimersByTime(60)
    expect(instance.state.open).toBe(true)
    expect(onValueChange.mock.calls[0][0]).toBe('one')
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-hover')
  })

  it('switches between items and closes on a press of the open one', () => {
    const { instance, triggers, popup } = setup()
    triggers[0].click()
    expect(instance.state.value.value).toBe('one')
    expect(triggers[0].getAttribute('aria-controls')).toBe(popup.id)
    triggers[1].click()
    expect(instance.state.value.value).toBe('two')
    expect(triggers[0].getAttribute('aria-expanded')).toBe('false')
    triggers[1].click()
    expect(instance.state.open).toBe(false)
  })

  it('opens from ArrowDown on a horizontal list', () => {
    const onValueChange = vi.fn()
    const { instance, triggers } = setup({ onValueChange })
    triggers[1].focus()
    key(triggers[1], 'ArrowDown')
    expect(instance.state.value.value).toBe('two')
    expect(onValueChange.mock.calls[0][1].reason).toBe('list-navigation')
  })

  it('closes on Escape', () => {
    const { instance, triggers } = setup()
    triggers[0].click()
    key(triggers[0], 'Escape')
    expect(instance.state.open).toBe(false)
  })

  it('keeps the value when onValueChange cancels', () => {
    const { instance, triggers } = setup({
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    triggers[0].click()
    expect(instance.state.open).toBe(false)
  })

  it('renders the focus guards and the viewport owner after the active trigger', () => {
    const { triggers } = setup()
    triggers[0].click()
    const owner = triggers[0].nextElementSibling?.nextElementSibling
    expect(triggers[0].nextElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    expect(owner?.getAttribute('aria-owns')).toBe('viewport')
    triggers[1].click()
    expect(triggers[0].nextElementSibling).toBe(triggers[1])
  })

  it('closes from the actions ref', () => {
    const actionsRef = { current: null as null | { close(): void } }
    const { instance } = setup({ defaultValue: 'one', actionsRef })
    expect(instance.state.open).toBe(true)
    actionsRef.current!.close()
    expect(instance.state.open).toBe(false)
  })
})
