import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderCitation } from './citation-fixture'

describe.skipIf(typeof document === 'undefined')('Citation in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/citation')
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/citation')
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    history.replaceState(null, '', location.pathname + location.search)
  })

  const render = (given?: Parameters<typeof renderCitation>[2]) => {
    // `mount` would bind the Positioner before its Portal is in the page, a microtask apart.
    const portal = { keepMounted: true }
    const rendered = renderCitation(k, module.citationPrimitive, { ...given, portal })
    cleanups.push(rendered.unmount)
    for (const { element } of rendered.markers) element.textContent = 'marker'
    rendered.list.style.marginTop = '3000px'
    rendered.listLink.textContent = 'Show in source list'
    for (const { backLinks } of rendered.entries) backLinks[0].textContent = 'Back'
    return rendered
  }
  const inView = (element: Element) => {
    const { top, bottom } = element.getBoundingClientRect()
    return top >= 0 && bottom <= window.innerHeight
  }

  it('goes from the popup to the entry and back, with the address of each', async () => {
    const parts = render()
    const [{ element }] = parts.markers
    const entry = parts.entries[0].element
    expect(inView(entry)).toBe(false)
    element.focus()
    await browser.userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(document.activeElement).toBe(parts.popup))
    parts.listLink.focus()
    await browser.userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(parts.instance.state.mounted).toBe(false))
    expect(location.hash).toBe('#root-source-1')
    expect(document.activeElement).toBe(entry)
    expect(inView(entry)).toBe(true)

    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(parts.entries[0].backLinks[0])
    await browser.userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(location.hash).toBe('#m1'))
    expect(document.activeElement).toBe(element)
    expect(inView(element)).toBe(true)
  })

  it('goes on from the entry with Tab after a NoteRef', async () => {
    const parts = render({ markers: [{ key: 'n1', source: 'b' }] })
    parts.markers[0].element.focus()
    await browser.userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(location.hash).toBe('#root-source-2'))
    expect(document.activeElement).toBe(parts.entries[1].element)
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(parts.entries[1].backLinks[0])
  })
})
