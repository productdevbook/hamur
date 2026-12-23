// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

describe('focusTrapPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let trap: typeof import('../../src/focus-trap')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    trap = await import('../../src/focus-trap')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(trap.focusTrapPrimitive, { host: k.testHost.host(), options })
  const render = (instance: { part: unknown }, slot: string, container?: () => Element | null) => {
    const part = mount(instance as never, slot, { tag: 'div', container })
    unmounts.push(part.unmount)
    return part.element
  }

  it('makes the region a tab stop with data-active and renders the guards while active', () => {
    const instance = create()
    const region = render(instance, 'root')
    const before = render(instance, 'beforeGuard', () => region)
    const after = render(instance, 'afterGuard', () => region)
    expect(region.getAttribute('tabindex')).toBe('-1')
    expect(region.hasAttribute('data-active')).toBe(true)
    for (const guard of [before, after]) {
      expect(guard.isConnected).toBe(true)
      expect(guard.getAttribute('tabindex')).toBe('0')
      expect(guard.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    }
  })

  it('renders no tab stop, no data-active and no guards while inactive', () => {
    const instance = create({ defaultActive: false })
    const region = render(instance, 'root')
    expect(region.hasAttribute('tabindex')).toBe(false)
    expect(region.hasAttribute('data-active')).toBe(false)
    expect(render(instance, 'beforeGuard', () => region).isConnected).toBe(false)
  })

  it('asks to deactivate on Escape with reason escape-key, and an uncontrolled trap does', () => {
    vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
    const onActiveChange = vi.fn()
    const instance = create({ onActiveChange })
    const region = render(instance, 'root')
    const after = render(instance, 'afterGuard', () => region)
    const button = document.createElement('button')
    region.prepend(button)
    button.focus()

    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    button.dispatchEvent(event)

    expect(onActiveChange).toHaveBeenCalledTimes(1)
    expect(onActiveChange.mock.calls[0][0]).toBe(false)
    expect(onActiveChange.mock.calls[0][1].reason).toBe('escape-key')
    expect(event.defaultPrevented).toBe(true)
    expect(region.hasAttribute('data-active')).toBe(false)
    expect(after.isConnected).toBe(false)
  })

  it('stays active when the change is canceled', () => {
    const instance = create({
      onActiveChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    const region = render(instance, 'root')
    region.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    expect(region.hasAttribute('data-active')).toBe(true)
  })

  it('moves focus from the after guard to the first tabbable when it comes from inside', () => {
    const instance = create()
    const region = render(instance, 'root')
    const first = document.createElement('button')
    const last = document.createElement('button')
    region.append(first, last)
    const after = render(instance, 'afterGuard', () => region)
    last.focus()
    after.dispatchEvent(new FocusEvent('focus', { relatedTarget: last }))
    expect(document.activeElement).toBe(first)
  })
})
