// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('splitterPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let splitter: typeof import('../../src/splitter')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    splitter = await import('../../src/splitter')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(splitter.splitterPrimitive, { host: k.testHost.host(), options })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    props: Record<string, unknown> = {},
    container?: () => Element | null,
  ) => {
    const part = mount(instance as never, slot, { tag: 'div', props, container })
    unmounts.push(part.unmount)
    return part.element
  }
  /** Two Panels and a Separator, bound before the Root as a renderer binds children first. */
  const layout = (options: Record<string, unknown> = {}, a: Record<string, unknown> = {}) => {
    const instance = create(options)
    const host = document.createElement('div')
    document.body.append(host)
    const first = render(instance, 'panel', { key: 'a', 'aria-label': 'Files', ...a }, () => host)
    const separator = render(instance, 'separator', { key: 's' }, () => host)
    const second = render(instance, 'panel', { key: 'b' }, () => host)
    const root = render(instance, 'root', {}, () => host)
    root.append(first, separator, second)
    return { instance, root, first, separator, second }
  }

  it('renders the default sizes before the first layout, and the fallback share for the rest', () => {
    const instance = create({ fallbackShare: 70 })
    const panel = render(instance, 'panel', { key: 'a', defaultSize: 30 })
    const other = render(instance, 'panel', { key: 'b' })
    expect(panel.style.flex).toBe('30 1 0px')
    expect(other.style.flex).toBe('70 1 0px')
  })

  it('makes the Separator a widget named after its primary Panel once the parts are known', async () => {
    const { separator } = layout({ defaultValue: { a: 30, b: 70 } })
    await flush()
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('tabindex')).toBe('0')
    expect(separator.getAttribute('aria-valuenow')).toBe('30')
    expect(separator.getAttribute('aria-label')).toBe('Files')
  })

  it('moves the Separator by step with the arrow keys and reports and commits the change', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { separator, first } = layout({
      defaultValue: { a: 30, b: 70 },
      onValueChange,
      onValueCommitted,
    })
    await flush()
    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(onValueChange.mock.calls[0][0]).toEqual({ a: 31, b: 69 })
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueCommitted.mock.calls[0][0]).toEqual({ a: 31, b: 69 })
    expect(separator.getAttribute('aria-valuenow')).toBe('31')
    expect(first.style.flex).toBe('31 1 0px')
  })

  it('keeps the layout when the change is canceled', async () => {
    const { separator } = layout({
      defaultValue: { a: 30, b: 70 },
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    await flush()
    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(separator.getAttribute('aria-valuenow')).toBe('30')
  })

  it('sets actionsRef once the Root is bound and clears it on unbind', async () => {
    const actionsRef = { current: null as null | { collapse(panel: string): void } }
    const onValueChange = vi.fn()
    const { first } = layout(
      { defaultValue: { a: 30, b: 70 }, actionsRef, onValueChange },
      { collapsible: true },
    )
    await flush()
    actionsRef.current!.collapse('a')
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    expect(first.hasAttribute('inert')).toBe(true)
    expect(first.hasAttribute('data-collapsed')).toBe(true)
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    expect(actionsRef.current).toBe(null)
  })

  it('takes Panels released and one bound a microtask later as one change, reason missing', async () => {
    const onValueChange = vi.fn()
    const instance = create({ defaultValue: { a: 20, b: 50, c: 30 }, onValueChange })
    const host = document.createElement('div')
    document.body.append(host)
    const part = (slot: string, key: string) =>
      mount(instance as never, slot, {
        tag: 'div',
        props: { key, 'aria-label': key },
        container: () => host,
      })
    const a = part('panel', 'a')
    const first = part('separator', 's1')
    const b = part('panel', 'b')
    const second = part('separator', 's2')
    const c = part('panel', 'c')
    const root = render(instance, 'root', {}, () => host)
    root.append(a.element, first.element, b.element, second.element, c.element)
    unmounts.push(a.unmount, first.unmount)
    await flush()
    expect(onValueChange).not.toHaveBeenCalled()
    for (const removed of [second, c, b]) removed.unmount()
    await Promise.resolve()
    const moved = mount(instance as never, 'panel', {
      tag: 'div',
      props: { key: 'c' },
      container: () => root,
    })
    unmounts.push(moved.unmount)
    await flush()
    expect(onValueChange.mock.calls.map(([, details]) => details.reason)).toEqual(['missing'])
    expect(onValueChange.mock.calls[0][0]).toEqual({ a: 70, c: 30 })
  })

  it('resolves a px defaultSize once when the Panels bind after the Root', async () => {
    const instance = create({})
    const root = render(instance, 'root')
    const first = render(instance, 'panel', { key: 'a', defaultSize: '300px' }, () => root)
    render(instance, 'separator', { key: 's', 'aria-label': 'Resize' }, () => root)
    const second = render(instance, 'panel', { key: 'b' }, () => root)
    for (const panel of [first, second]) {
      panel.getBoundingClientRect = () => ({ width: 500, height: 500 }) as DOMRect
    }
    await flush()
    expect(first.style.flex).toBe('30 1 0px')
    expect(second.style.flex).toBe('70 1 0px')
  })
})
