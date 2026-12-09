// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadStepper() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/stepper')
  return { ...k, kernel, ...module }
}

const STEPS = ['a', 'b', 'c']
const click = () => new MouseEvent('click', { bubbles: true, cancelable: true })

describe('stepperPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadStepper>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadStepper()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.stepperPrimitive, {
      host: s.testHost.host(),
      options: { defaultValue: 'a', ...options },
    })
  type Instance = ReturnType<typeof create>
  const api = (instance: Instance) =>
    instance.api as unknown as import('../../src/stepper').StepperApi
  const add = (instance: Instance, slot: string, tag: string, props: Record<string, unknown>) => {
    const part = mount(instance, slot, { tag, props: { key: {}, ...props } })
    unmounts.push(part.unmount)
    return part
  }
  const build = (instance: Instance, { triggers = false, keepMounted = true } = {}) => {
    const root = add(instance, 'root', 'div', {})
    const list = add(instance, 'list', 'ol', { 'aria-label': 'Steps' })
    const items = STEPS.map((value) => add(instance, 'item', 'li', { value }).element)
    const steps = triggers
      ? STEPS.map((value) => add(instance, 'trigger', 'button', { item: { value } }).element)
      : []
    const panelProps = STEPS.map((value) => ({
      key: {},
      value,
      id: `panel-${value}`,
      keepMounted,
    }))
    const panels = panelProps.map((props) => add(instance, 'panel', 'div', props).element)
    const next = add(instance, 'next', 'button', {}).element
    const previous = add(instance, 'previous', 'button', {}).element
    instance.commit()
    api(instance).sync()
    return { root, list, items, steps, panels, panelProps, next, previous }
  }

  it("marks the current Item with aria-current in 'list' and hides the other Panels", () => {
    const instance = create()
    const { items, panels } = build(instance)

    expect(items.map((item) => item.getAttribute('aria-current'))).toEqual(['step', null, null])
    expect(items.map((item) => item.getAttribute('data-index'))).toEqual(['0', '1', '2'])
    expect(panels.map((panel) => panel.hasAttribute('hidden'))).toEqual([false, true, true])
    expect(panels[0].getAttribute('role')).toBe('group')
  })

  it('moves to the next step on a Next press, and keeps Previous aria-disabled at the first', () => {
    const onValueChange = vi.fn()
    const instance = create({ onValueChange })
    const { next, previous } = build(instance)

    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    previous.dispatchEvent(click())
    expect(onValueChange).not.toHaveBeenCalled()

    next.dispatchEvent(click())
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')
    expect(previous.hasAttribute('aria-disabled')).toBe(false)
  })

  it("renders a tablist of tabs in 'tabs', each controlling its mounted Panel", () => {
    const instance = create({ pattern: 'tabs' })
    const { list, items, steps, panels } = build(instance, { triggers: true, keepMounted: false })

    expect(list.element.getAttribute('role')).toBe('tablist')
    expect(items[0].getAttribute('role')).toBe('presentation')
    expect(steps.map((step) => step.getAttribute('role'))).toEqual(['tab', 'tab', 'tab'])
    expect(steps.map((step) => step.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ])
    expect(panels.map((panel) => panel.isConnected)).toEqual([true, false, false])
    expect(steps[0].getAttribute('aria-controls')).toBe('panel-a')
    expect(steps[1].hasAttribute('aria-controls')).toBe(false)
  })

  it('gives a kept-mounted Panel the transition states of a step change before hiding it', async () => {
    const instance = create()
    const { panels, panelProps, next } = build(instance)
    // jsdom has no Web Animations: no running animation, so the exit ends a frame later.
    for (const panel of panels) Object.assign(panel, { getAnimations: () => [] })
    const status = (index: number) =>
      (
        instance.part('panel' as never, panelProps[index]).evaluate(panelProps[index]).state as {
          transitionStatus: unknown
        }
      ).transitionStatus
    expect(panels[0].hasAttribute('data-ending-style')).toBe(false)
    expect(panels[1].hasAttribute('hidden')).toBe(true)

    next.dispatchEvent(click())

    expect(panels[0].hasAttribute('data-ending-style')).toBe(true)
    expect(status(0)).toBe('ending')
    expect(status(1)).toBe('starting')
    expect(panels[0].hasAttribute('hidden')).toBe(false)
    expect(panels[1].hasAttribute('data-starting-style')).toBe(true)
    expect(panels[1].hasAttribute('hidden')).toBe(false)
    await vi.waitFor(() => expect(panels[0].hasAttribute('hidden')).toBe(true))
    expect(panels[0].hasAttribute('data-ending-style')).toBe(false)
    expect(status(0)).toBe(undefined)
    await vi.waitFor(() => expect(panels[1].hasAttribute('data-starting-style')).toBe(false))
  })

  it('sets actionsRef once the Root is bound and clears it on unbind', () => {
    const actionsRef = { current: null as { next(): boolean } | null }
    const onValueChange = vi.fn()
    const instance = create({ actionsRef, onValueChange })
    const { root } = build(instance)

    expect(actionsRef.current?.next()).toBe(true)
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    root.unmount()
    expect(actionsRef.current).toBe(null)
  })
})
