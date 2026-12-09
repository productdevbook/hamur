// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

describe('breadcrumbPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let breadcrumb: typeof import('../../src/breadcrumb')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    breadcrumb = await import('../../src/breadcrumb')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(breadcrumb.breadcrumbPrimitive, { host: k.testHost.host(), options })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    props: Record<string, unknown> = {},
    container?: () => Element | null | undefined,
  ) => {
    const tag = (breadcrumb.breadcrumbTags as Record<string, string>)[slot]
    const part = mount(instance, slot, { tag, props, container })
    unmounts.push(part.unmount)
    return part.element
  }

  it('names the Root by labels.root unless it is given aria-label or aria-labelledby', () => {
    expect(render(create(), 'root').getAttribute('aria-label')).toBe('Breadcrumb')
    expect(render(create({ labels: { root: 'Trail' } }), 'root').getAttribute('aria-label')).toBe(
      'Trail',
    )
    expect(render(create(), 'root', { 'aria-label': 'Here' }).getAttribute('aria-label')).toBe(
      'Here',
    )
    const labelled = render(create(), 'root', { 'aria-labelledby': 'heading' })
    expect(labelled.hasAttribute('aria-label')).toBe(false)
    expect(labelled.getAttribute('aria-labelledby')).toBe('heading')
  })

  it('marks an active Link as the current page and leaves another unmarked', () => {
    const instance = create()
    const active = render(instance, 'link', { active: true })
    const plain = render(instance, 'link')
    expect(active.getAttribute('aria-current')).toBe('page')
    expect(active.hasAttribute('data-active')).toBe(true)
    expect(plain.hasAttribute('aria-current')).toBe(false)
    expect(plain.hasAttribute('data-active')).toBe(false)
    expect(instance.part('link', { active: true }).evaluate({ active: true }).state).toEqual({
      active: true,
    })
  })

  it('marks the Page current and hides the Separator and the Ellipsis', () => {
    const instance = create()
    expect(render(instance, 'page').getAttribute('aria-current')).toBe('page')
    expect(render(instance, 'separator').getAttribute('aria-hidden')).toBe('true')
    expect(render(instance, 'ellipsis').getAttribute('aria-hidden')).toBe('true')
  })

  it('warns once bound when a Separator is an li inside an Item, not beside one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const instance = create()
    const item = render(instance, 'item')
    render(instance, 'separator')
    await Promise.resolve()
    expect(warn).not.toHaveBeenCalled()
    render(instance, 'separator', {}, () => item)
    await Promise.resolve()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain('Breadcrumb.Separator')
  })

  it('collapses the Collection entries with the Root labels', () => {
    const entries = breadcrumb.getBreadcrumbCollectionEntries(
      { labels: { ellipsis: '{count} more' } },
      ['a', 'b', 'c', 'd', 'e'],
      { maxItems: 3 },
    )
    expect(entries.map((entry) => entry.key)).toEqual(['item-0', 'ellipsis', 'item-4'])
    expect(entries[1]).toMatchObject({ type: 'ellipsis', label: '3 more', start: 1, end: 4 })
  })
})
