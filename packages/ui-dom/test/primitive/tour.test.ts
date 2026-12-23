// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadTour() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { tourPrimitive } = await import('../../src/tour-primitive')
  return { ...k, kernel, tourPrimitive }
}

const STEPS = [
  { id: 'one', target: '#target-one' },
  { id: 'two', target: '#target-two' },
]

describe('Tour through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadTour>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadTour()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.tourPrimitive, {
      host: s.testHost.host(),
      options: { steps: STEPS, ...options },
    })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const page = () => {
    for (const id of ['target-one', 'target-two']) {
      const target = document.createElement('button')
      target.id = id
      document.body.append(target)
    }
  }
  const setup = (options: Record<string, unknown> = {}) => {
    page()
    const instance = create(options)
    const trigger = render(instance, 'trigger', {
      tag: 'button',
      props: { id: 'trigger', key: 'trigger' },
    }).element
    const portal = render(instance, 'portal')
    render(instance, 'positioner', { container: () => portal.element })
    const popup = render(instance, 'popup', { container: () => portal.element })
    const previous = render(instance, 'previous', {
      tag: 'button',
      container: () => popup.element,
    })
    const next = render(instance, 'next', { tag: 'button', container: () => popup.element })
    instance.hydrated()
    return { instance, trigger, portal, popup, previous, next }
  }

  it('opens at the first step on a Trigger press and names the popup by its step', () => {
    const { trigger, popup, previous } = setup()
    trigger.click()
    expect(popup.element.isConnected).toBe(true)
    expect(popup.element.getAttribute('aria-label')).toBe('Step 1 of 2')
    expect(popup.element.hasAttribute('data-first')).toBe(true)
    expect(previous.element.getAttribute('aria-disabled')).toBe('true')
    expect(previous.element.hasAttribute('disabled')).toBe(false)
  })

  it('moves with Next, then closes with complete on the last step', () => {
    const onOpenChange = vi.fn()
    const onStepChange = vi.fn()
    const { trigger, popup, previous, next } = setup({ onOpenChange, onStepChange })
    trigger.click()
    next.element.click()
    expect(onStepChange.mock.lastCall?.[0]).toBe('two')
    expect(onStepChange.mock.lastCall?.[1].reason).toBe('next-press')
    expect(popup.element.hasAttribute('data-last')).toBe(true)
    expect(popup.element.getAttribute('data-direction')).toBe('next')
    expect(previous.element.hasAttribute('aria-disabled')).toBe(false)
    next.element.click()
    expect(onOpenChange.mock.lastCall?.[0]).toBe(false)
    expect(onOpenChange.mock.lastCall?.[1].reason).toBe('complete')
  })

  it('starts at the step of the pressed Trigger', () => {
    page()
    const instance = create()
    const trigger = render(instance, 'trigger', {
      tag: 'button',
      props: { id: 'trigger', key: 'trigger', step: 'two' },
    }).element
    const portal = render(instance, 'portal')
    render(instance, 'positioner', { container: () => portal.element })
    const popup = render(instance, 'popup', { container: () => portal.element })
    instance.hydrated()
    trigger.click()
    expect(popup.element.getAttribute('aria-label')).toBe('Step 2 of 2')
  })

  it('marks the Trigger as opening a dialog', () => {
    const { trigger } = setup()
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
  })

  it('is a dialog named by its Title, without aria-modal or aria-live', () => {
    const { instance, trigger, popup } = setup()
    render(instance, 'title', { tag: 'h2', props: { id: 'title' }, container: () => popup.element })
    render(instance, 'description', {
      tag: 'p',
      props: { id: 'description' },
      container: () => popup.element,
    })
    trigger.click()
    expect(popup.element.getAttribute('role')).toBe('dialog')
    expect(popup.element.getAttribute('tabindex')).toBe('-1')
    expect(popup.element.getAttribute('aria-labelledby')).toBe('title')
    expect(popup.element.getAttribute('aria-describedby')).toBe('description')
    expect(popup.element.hasAttribute('aria-label')).toBe(false)
    expect(popup.element.hasAttribute('aria-busy')).toBe(false)
    expect(popup.element.hasAttribute('aria-modal')).toBe(false)
    expect(popup.element.hasAttribute('aria-live')).toBe(false)
  })

  it('is busy while the next target resolves', () => {
    const { trigger, popup, next } = setup({
      steps: [STEPS[0], { id: 'late', target: '#late' }],
    })
    trigger.click()
    expect(popup.element.hasAttribute('aria-busy')).toBe(false)
    next.element.click()
    expect(popup.element.getAttribute('aria-busy')).toBe('true')
  })

  it('looks the targets up only once the renderer reported the commit', () => {
    page()
    const instance = create({ defaultOpen: true })
    const portal = render(instance, 'portal')
    expect(instance.api).toBeDefined()
    expect(instance.state.shownStepId).toBe(null)
    expect(portal.element.isConnected).toBe(false)
    instance.hydrated()
    expect(instance.state.shownStepId).toBe('one')
    expect(portal.element.isConnected).toBe(true)
  })

  it('puts the pointer blocker first in the Portal while modal, inert once closed', () => {
    vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
    const { trigger, portal, next } = setup({ keyboardNavigation: false })
    trigger.click()
    const blocker = portal.element.firstElementChild as HTMLElement
    expect(blocker.getAttribute('role')).toBe('presentation')
    expect(blocker.hasAttribute('data-base-ui-inert')).toBe(true)
    expect(blocker.hasAttribute('inert')).toBe(false)
    next.element.click()
    next.element.click()
    expect(blocker.isConnected).toBe(false)
  })

  it('renders no blocker with modal false', () => {
    const { trigger, portal } = setup({ modal: false })
    trigger.click()
    expect(portal.element.querySelector('[data-base-ui-inert]')).toBe(null)
  })

  it('stays asleep while closed, and wakes in development for duplicate step ids', () => {
    expect(create().awake).toBe(false)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const duplicated = create({ steps: [STEPS[0], { ...STEPS[1], id: 'one' }] })
    expect(duplicated.awake).toBe(true)
    expect(duplicated.api).toBeDefined()
    expect(warn.mock.calls[0][0]).toMatch(/duplicate step ids/)
  })
})
