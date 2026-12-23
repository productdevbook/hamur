import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderLoadingOverlay } from './loading-overlay-fixture'

describe.skipIf(typeof document === 'undefined')('LoadingOverlay in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/loading-overlay')
  let bindPart: typeof import('../src/primitive').bindPart
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/loading-overlay')
    bindPart = (await import('../src/primitive')).bindPart
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
  })

  const render = (
    options: Record<string, unknown> = {},
    given: Parameters<typeof renderLoadingOverlay>[3] = {},
  ) => {
    const rendered = renderLoadingOverlay(k, module.loadingOverlayPrimitive, bindPart, {
      options: { delay: 0, minDuration: 0, ...options },
      ...given,
    })
    cleanups.push(rendered.unmount)
    rendered.root.style.cssText = 'position:relative;width:300px;height:200px'
    rendered.overlay.style.cssText = 'position:absolute;inset:0'
    return rendered
  }
  const addInput = (place: 'append' | 'prepend') => {
    const input = document.createElement('input')
    document.body[place](input)
    return input
  }
  const block = (rendered: ReturnType<typeof render>) => {
    rendered.first.focus()
    rendered.update({ loading: true })
    expect(rendered.content.inert).toBe(true)
    expect(document.activeElement).toBe(rendered.root)
  }

  it.each([
    { overlay: '<input name="cancel">', stops: 1 },
    { overlay: 'Saving', stops: 0 },
  ])('Tab skips the Content and goes on from it, over $overlay', async ({ overlay, stops }) => {
    const rendered = render({}, { overlay })
    const before = addInput('prepend')
    const after = addInput('append')
    block(rendered)
    const cancel = Array.from(rendered.overlay.querySelectorAll('input'))
    expect(cancel).toHaveLength(stops)
    for (const next of [...cancel, after]) {
      await browser.userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(next)
    }
    expect(rendered.root.hasAttribute('tabindex')).toBe(false)
    for (const next of [...cancel, before]) {
      await browser.userEvent.keyboard('{Shift>}{Tab}{/Shift}')
      expect(document.activeElement).toBe(next)
    }
  })

  it('takes no press and no Enter in the Content, under an Overlay that lets them through', async () => {
    const click = vi.fn()
    const submit = vi.fn((event: Event) => event.preventDefault())
    const rendered = render(
      {},
      {
        content:
          '<form><input name="street"><button style="display:block;width:300px;height:100px">Save</button></form>',
      },
    )
    const button = rendered.content.querySelector('button')!
    button.addEventListener('click', click)
    rendered.content.addEventListener('submit', submit)
    rendered.overlay.style.pointerEvents = 'none'
    rendered.root.dataset.testid = 'region'
    const press = () =>
      browser.userEvent.click(browser.page.getByTestId('region'), {
        position: { x: 150, y: 70 },
        force: true,
      })
    await press()
    expect(click).toHaveBeenCalledTimes(1)
    expect(submit).toHaveBeenCalledTimes(1)
    block(rendered)
    await browser.userEvent.keyboard('{Enter}')
    await press()
    expect(click).toHaveBeenCalledTimes(1)
    expect(submit).toHaveBeenCalledTimes(1)
    rendered.update({ loading: false })
    await press()
    expect(click).toHaveBeenCalledTimes(2)
  })

  it('gives focus back in the step that takes `inert` away', () => {
    const focused: (Element | null)[] = []
    const rendered = render({
      onBlockedChange: () => focused.push(document.activeElement),
    })
    block(rendered)
    rendered.first.focus()
    expect(document.activeElement).toBe(rendered.root)
    rendered.update({ loading: false })
    expect(focused).toEqual([rendered.root, rendered.first])
  })

  it('stays on the Root when the element was hidden meanwhile', () => {
    const rendered = render()
    block(rendered)
    rendered.first.style.display = 'none'
    rendered.update({ loading: false })
    expect(rendered.content.inert).toBe(false)
    expect(document.activeElement).toBe(rendered.root)
  })

  it('works in a modal dialog, and a modal dialog of the Content works while it is blocked', () => {
    const outer = document.createElement('dialog')
    document.body.append(outer)
    outer.showModal()
    const rendered = render(
      {},
      { container: outer, content: '<input><dialog><input name="inner"></dialog>' },
    )
    block(rendered)
    const dialog = rendered.content.querySelector('dialog')!
    dialog.showModal()
    const inner = dialog.querySelector('input')!
    inner.blur()
    inner.focus()
    expect(document.activeElement).toBe(inner)
    dialog.close()
    rendered.root.focus()
    rendered.update({ loading: false })
    expect(rendered.content.inert).toBe(false)
  })

  it('plays its enter and its exit', async () => {
    const style = document.createElement('style')
    style.textContent =
      '.veil{opacity:1;transition:opacity 80ms linear}' +
      '.veil[data-starting-style],.veil[data-ending-style]{opacity:0}'
    document.body.append(style)
    const rendered = render()
    rendered.overlay.className = 'veil'
    const seen: string[] = []
    for (const type of ['transitionrun', 'transitionend']) {
      rendered.overlay.addEventListener(type, () => seen.push(type))
    }
    rendered.update({ loading: true })
    await vi.waitFor(() => expect(seen).toEqual(['transitionrun', 'transitionend']))
    rendered.update({ loading: false })
    expect(rendered.overlay.isConnected).toBe(true)
    expect(rendered.content.inert).toBe(false)
    await vi.waitFor(() => expect(rendered.overlay.isConnected).toBe(false))
    expect(seen).toHaveLength(4)
  })
})
