// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadCollapsible() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/collapsible')
  return { ...k, kernel, ...module }
}

const click = () => new MouseEvent('click', { bubbles: true, cancelable: true })

describe('collapsiblePrimitive', () => {
  let s: Awaited<ReturnType<typeof loadCollapsible>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadCollapsible()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.collapsiblePrimitive, { host: s.testHost.host(env), options })
  const api = (instance: ReturnType<typeof create>) =>
    instance.api as import('../../src/collapsible').CollapsibleApi
  const dom = (instance: ReturnType<typeof create>, panel: Record<string, unknown> = {}) => {
    const parts = {
      root: mount(instance, 'root', { tag: 'div' }),
      trigger: mount(instance, 'trigger', { tag: 'button' }),
      panel: mount(instance, 'panel', { tag: 'div', props: panel }),
    }
    unmounts.push(...Object.values(parts).map((part) => part.unmount))
    return parts
  }

  it('has a root, a pressable trigger and a panel, the `collapsible` capability`s', () => {
    expect(s.collapsibleTags).toEqual({ root: 'div', trigger: 'button', panel: 'div' })
    const { root, trigger, panel } = s.collapsiblePrimitive.slots
    expect(root.names).toEqual([
      'data-slot',
      'data-open',
      'data-closed',
      'data-disabled',
      'data-starting-style',
      'data-ending-style',
    ])
    expect(trigger.names).toEqual(
      expect.arrayContaining([
        'data-slot',
        'data-panel-open',
        'aria-controls',
        'aria-expanded',
        'disabled',
      ]),
    )
    expect(panel.names).toEqual([
      'data-slot',
      'data-open',
      'data-closed',
      'data-disabled',
      'data-starting-style',
      'data-ending-style',
      'hidden',
      'style',
    ])
    expect(Object.keys(trigger.props)).toEqual(['disabled', 'nativeButton'])
    expect(Object.keys(panel.props)).toEqual(['hiddenUntilFound', 'keepMounted'])
    expect(s.collapsiblePrimitive.capabilities).toEqual({
      collapsible: { name: 'collapsible', slots: ['panel'] },
    })
  })

  it.each([
    { name: 'closed', defaultOpen: false, panel: {}, present: false, hidden: '' },
    {
      name: 'closed and kept',
      defaultOpen: false,
      panel: { keepMounted: true },
      present: true,
      hidden: '',
    },
    {
      name: 'closed until found',
      defaultOpen: false,
      panel: { hiddenUntilFound: true },
      present: true,
      hidden: '',
    },
    { name: 'open', defaultOpen: true, panel: {}, present: true, hidden: undefined },
  ])('renders a $name panel on the server', ({ defaultOpen, panel, present, hidden }) => {
    const instance = create({ defaultOpen }, 'server')
    const trigger = s.testHost.render(instance, 'trigger')
    const rendered = s.testHost.render(instance, 'panel', panel)
    expect(trigger.result.attrs['aria-expanded']).toBe(String(defaultOpen))
    expect(rendered.result.present).toBe(present)
    expect(rendered.result.attrs.hidden).toBe(hidden)
    expect(rendered.result.attrs.style).toBe(
      '--collapsible-panel-height:auto;--collapsible-panel-width:auto',
    )
    expect(rendered.result.state).toEqual({
      open: defaultOpen,
      disabled: false,
      transitionStatus: defaultOpen ? 'idle' : undefined,
    })
  })

  it('opens on a trigger click, naming the panel, and reports the press', () => {
    const onOpenChange = vi.fn()
    const instance = create({ onOpenChange })
    const { trigger, panel } = dom(instance, { keepMounted: true })
    expect(trigger.element.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.element.hasAttribute('aria-controls')).toBe(false)
    trigger.element.dispatchEvent(click())
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(trigger.element.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.element.getAttribute('aria-controls')).toBe(panel.element.id)
    expect(panel.element.hasAttribute('data-open')).toBe(true)
    expect(panel.element.hasAttribute('hidden')).toBe(false)
  })

  it('keeps the state when `onOpenChange` cancels, and ignores a disabled trigger', () => {
    const instance = create({
      onOpenChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    const { trigger } = dom(instance)
    trigger.element.dispatchEvent(click())
    expect(instance.state.open).toBe(false)
    const onOpenChange = vi.fn()
    const disabled = create({ disabled: true, onOpenChange })
    const parts = dom(disabled)
    expect(parts.trigger.element.hasAttribute('data-disabled')).toBe(true)
    parts.trigger.element.dispatchEvent(click())
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(disabled.state.open).toBe(false)
  })

  it('evaluates each part once per open, close and status frame', async () => {
    const instance = create()
    const root = s.testHost.render(instance, 'root')
    const trigger = s.testHost.render(instance, 'trigger')
    const panel = s.testHost.render(instance, 'panel', { keepMounted: true })
    const counts = () => [root.renders, trigger.renders, panel.renders]
    const before = counts()
    api(instance).toggle()
    expect(counts()).toEqual(before.map((n) => n + 1))
    expect(root.result.state.transitionStatus).toBe('starting')
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(counts()).toEqual(before.map((n) => n + 2))
    expect(root.result.state.transitionStatus).toBe('idle')
    api(instance).toggle()
    expect(counts()).toEqual(before.map((n) => n + 3))
  })

  it('opens a panel hidden until found on `beforematch`, with no press reason', () => {
    const onOpenChange = vi.fn()
    const instance = create({ onOpenChange })
    const { panel } = dom(instance, { hiddenUntilFound: true })
    expect(panel.element.hasAttribute('hidden')).toBe(true)
    panel.element.dispatchEvent(new Event('beforematch'))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('none')
    expect(instance.state.open).toBe(true)
    expect(panel.element.hasAttribute('hidden')).toBe(false)
  })

  it('stops the animation replay of an initially open panel until it closes', () => {
    const instance = create({ defaultOpen: true })
    s.testHost.render(instance, 'panel')
    expect(s.getCollapsiblePanelAnimationOverride(instance)).toEqual({ animationName: 'none' })
    api(instance).toggle()
    expect(s.getCollapsiblePanelAnimationOverride(instance)).toBe(undefined)
  })
})
