// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadTimer() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/timer')
  return { ...k, kernel, ...module }
}

const click = () => new MouseEvent('click', { bubbles: true, cancelable: true })

describe('timerPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadTimer>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadTimer()
  })
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: 0 })
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.timerPrimitive, {
      host: s.testHost.host(env),
      options: { duration: 300000, locale: 'en-US', ...options },
    })
  const api = (instance: ReturnType<typeof create>) =>
    instance.api as unknown as import('../../src/timer').TimerApi
  const parts = (instance: ReturnType<typeof create>, action = 'toggle') => {
    const label = mount(instance, 'label')
    const value = mount(instance, 'value', { tag: 'time' })
    const trigger = mount(instance, 'trigger', { tag: 'button', props: { action, amount: 60000 } })
    unmounts.push(label.unmount, value.unmount, trigger.unmount)
    return { label, value, trigger }
  }
  const bindRoot = (instance: ReturnType<typeof create>) => {
    const status = mount(instance, 'status', { tag: 'div' })
    const root = mount(instance, 'root', { tag: 'div' })
    unmounts.push(status.unmount, root.unmount)
    return root
  }

  it('draws the time without the clock until the Root is bound', () => {
    const instance = create({ defaultValue: { elapsed: 60000, startedAt: null } })
    const { value, trigger } = parts(instance)
    expect(value.element.getAttribute('datetime')).toBe('PT4M')
    expect(value.element.getAttribute('role')).toBe('timer')
    expect(trigger.element.getAttribute('aria-label')).toBe('Resume')
    expect(s.getTimerValueText(instance.state as never, instance.options as never).formatted).toBe(
      '4:00',
    )
  })

  it('names the Value by the Label once the Label is mounted', () => {
    const instance = create()
    const { label, value } = parts(instance)
    expect(value.element.getAttribute('aria-labelledby')).toBe(label.element.id)
    label.unmount()
    expect(value.element.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('starts the clock on a Trigger press once the Root is bound, and shows the time per step', () => {
    const onValueChange = vi.fn()
    const instance = create({ onValueChange })
    const { value, trigger } = parts(instance)
    const root = bindRoot(instance)
    expect(root.element.hasAttribute('data-idle')).toBe(true)

    trigger.element.dispatchEvent(click())
    api(instance).sync()

    expect(onValueChange.mock.calls[0][0]).toEqual({ elapsed: 0, startedAt: 0 })
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(root.element.hasAttribute('data-running')).toBe(true)
    expect(trigger.element.getAttribute('aria-label')).toBe('Pause')
    vi.advanceTimersByTime(1000)
    expect(value.element.getAttribute('datetime')).toBe('PT4M59S')
  })

  it('makes a Trigger whose action does not apply aria-disabled, ignoring its press', () => {
    const onValueChange = vi.fn()
    const instance = create({ onValueChange })
    const { trigger } = parts(instance, 'pause')
    bindRoot(instance)

    expect(trigger.element.getAttribute('aria-disabled')).toBe('true')
    expect(trigger.element.hasAttribute('data-disabled')).toBe(true)
    trigger.element.dispatchEvent(click())
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('sets actionsRef once the Root is bound and clears it on unbind', () => {
    const actionsRef = { current: null as { getValue(): unknown } | null }
    const instance = create({ actionsRef })
    parts(instance)
    expect(actionsRef.current).toBe(null)
    const root = bindRoot(instance)
    expect(actionsRef.current?.getValue()).toEqual({ elapsed: 0, startedAt: null })
    root.unmount()
    expect(actionsRef.current).toBe(null)
  })
})
