import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderListDetail } from './list-detail-fixture'
import { mount } from './primitive/mount'
import type { ListDetailFixtureOptions } from './list-detail-fixture'

const NARROW = `
  .pair { display: flex; }
  .pair > * { flex: 1 1 0; min-width: 0; }
  .pair[data-view='list'] > .detail, .pair[data-view='detail'] > .list, .pair > .line {
    display: none;
  }
`

const isFirefox = /Firefox/.test(globalThis.navigator?.userAgent)

describe.skipIf(typeof document === 'undefined')('ListDetail in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/list-detail')
  let splitter: typeof import('../src/splitter')
  let bindPart: typeof import('../src/primitive').bindPart
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/list-detail')
    splitter = await import('../src/splitter')
    bindPart = (await import('../src/primitive')).bindPart
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    window.scrollTo(0, 0)
  })

  const frames = async (count = 3) => {
    for (let i = 0; i < count; i += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
  }
  const addStyle = (css: string) => {
    const style = document.createElement('style')
    style.textContent = css
    document.body.append(style)
    return style
  }
  const setup = async (
    width: number,
    { css = '', ...given }: ListDetailFixtureOptions & { css?: string } = {},
  ) => {
    addStyle(
      `.box { container-type: inline-size } @container (max-width: 400px) { ${NARROW} } ${css}`,
    )
    const box = document.createElement('div')
    box.className = 'box'
    document.body.append(box)
    const rendered = renderListDetail(k, module.listDetailPrimitive, bindPart, {
      container: box,
      ...given,
    })
    cleanups.push(rendered.unmount)
    rendered.root.classList.add('pair')
    rendered.list.classList.add('list')
    rendered.detail.classList.add('detail')
    const setWidth = async (next: number) => {
      box.style.width = `${next}px`
      await frames()
    }
    await setWidth(width)
    return { ...rendered, box, setWidth }
  }
  const isStacked = (element: HTMLElement) => element.hasAttribute('data-stacked')

  it('sees the layout of a container query, both ways', async () => {
    const onStackedChange = vi.fn()
    const onError = vi.fn()
    window.addEventListener('error', onError)
    cleanups.push(() => window.removeEventListener('error', onError))
    const { root, back, setWidth } = await setup(300, { options: { onStackedChange } })
    expect(isStacked(root)).toBe(true)
    await setWidth(800)
    expect(isStacked(root)).toBe(false)
    expect(back.hidden).toBe(true)
    await setWidth(300)
    expect(isStacked(root)).toBe(true)
    expect(onStackedChange.mock.calls.map(([stacked]) => stacked)).toEqual([true, false, true])
    expect(onError).not.toHaveBeenCalled()
  })

  it('sees a rule that changes with no change of size of the Root', async () => {
    const { root } = await setup(800)
    expect(isStacked(root)).toBe(false)
    const { width, height } = root.getBoundingClientRect()
    root.style.height = `${height}px`
    const style = addStyle(NARROW)
    await frames()
    expect(isStacked(root)).toBe(true)
    expect(root.getBoundingClientRect().width).toBe(width)
    expect(root.getBoundingClientRect().height).toBe(height)
    style.remove()
    await frames()
    expect(isStacked(root)).toBe(false)
  })

  it('keeps the state while the Root is hidden', async () => {
    const { root, box } = await setup(300)
    box.style.display = 'none'
    await frames()
    expect(isStacked(root)).toBe(true)
  })

  it('goes to the Title by the keyboard and back to the Item, with the hidden pane out of reach', async () => {
    const { item, title, back } = await setup(300)
    const outside = document.createElement('input')
    document.body.append(outside)
    item('b').focus()
    await browser.userEvent.keyboard('{Enter}')
    await frames()
    expect(document.activeElement).toBe(title)
    await browser.userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(back)
    await browser.userEvent.keyboard('{Enter}')
    await frames()
    expect(document.activeElement).toBe(item('b'))
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(item('c'))
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(outside)
  })

  it('repairs the focus the browser drops when a pane hides', async () => {
    const { item, title, input, back, setWidth } = await setup(800, {
      options: { defaultValue: 'b' },
    })
    item('a').focus()
    await setWidth(300)
    expect(document.activeElement).toBe(title)
    input.focus()
    await setWidth(800)
    expect(document.activeElement).toBe(input)
    await setWidth(300)
    expect(document.activeElement).toBe(input)
    back.click()
    await frames()
    await setWidth(800)
    input.focus()
    await setWidth(300)
    expect(document.activeElement).toBe(item('b'))
  })

  it('stays stacked while the list plays its exit', async () => {
    const onStackedChange = vi.fn()
    const { root, item, title, list } = await setup(300, {
      options: { onStackedChange },
      css: '.list, .detail { transition: opacity 150ms, display 150ms allow-discrete } .pair[data-view=detail] > .list { opacity: 0 }',
    })
    item('a').click()
    await frames(2)
    // Firefox hides the pane at once: it has no transition of `display`.
    expect(list.getClientRects()).toHaveLength(isFirefox ? 0 : 1)
    expect(isStacked(root)).toBe(true)
    await vi.waitFor(() => expect(list.getClientRects()).toHaveLength(0))
    await frames()
    expect(isStacked(root)).toBe(true)
    expect(onStackedChange).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(title)
  })

  // Firefox hides the pane at once: it has no transition of `display`.
  describe.skipIf(isFirefox)('a pane that plays its exit', () => {
    const css =
      '.list, .detail { transition: opacity 400ms, display 400ms allow-discrete } .pair[data-view=detail] > .list { opacity: 0 }'

    it('is out of reach until it is hidden', async () => {
      const { item, title, list } = await setup(300, { css })
      item('a').click()
      await frames(2)
      expect(list.getClientRects()).toHaveLength(1)
      expect(document.activeElement).toBe(title)
      item('b').focus()
      expect(document.activeElement).toBe(title)
      await vi.waitFor(() => expect(list.getClientRects()).toHaveLength(0))
      await frames()
      expect(list.hasAttribute('inert')).toBe(false)
    })

    it('is back in reach when the exit is interrupted', async () => {
      const { item, list, update } = await setup(300, { css, options: { value: null } })
      item('a').focus()
      update({ value: 'a' })
      await frames(2)
      expect(list.hasAttribute('inert')).toBe(true)
      update({ value: null })
      await frames(2)
      expect(list.hasAttribute('inert')).toBe(false)
      expect(document.activeElement).toBe(item('a'))
    })

    it('keeps the `inert` of the app', async () => {
      const { list, update } = await setup(300, { css, options: { value: null } })
      list.setAttribute('inert', '')
      update({ value: 'a' })
      await frames(2)
      expect(list.getClientRects()).toHaveLength(1)
      update({ value: null })
      await frames(2)
      expect(list.hasAttribute('inert')).toBe(true)
    })
  })

  it('moves the focus once a hidden Root is shown again', async () => {
    const { box, item, title, update } = await setup(300, { options: { value: null } })
    item('a').focus()
    box.style.display = 'none'
    await frames()
    update({ value: 'a' })
    await frames()
    expect(document.activeElement).not.toBe(title)
    box.style.display = ''
    await frames()
    expect(document.activeElement).toBe(title)
  })

  it('leaves a field outside that has the focus when a hidden Root is shown again', async () => {
    const { root, box, item, update } = await setup(300, { options: { value: null } })
    const outside = document.createElement('input')
    document.body.append(outside)
    item('a').focus()
    box.style.display = 'none'
    outside.focus()
    update({ value: 'a' })
    await frames()
    box.style.display = ''
    await frames()
    expect(root.dataset.view).toBe('detail')
    expect(document.activeElement).toBe(outside)
  })

  it('moves nothing after a blur, and repairs the focus of a hidden Back', async () => {
    const { root, item, back, title, setWidth } = await setup(800, {
      options: { defaultValue: 'b' },
    })
    item('a').focus()
    item('a').blur()
    await frames()
    await setWidth(300)
    expect(isStacked(root)).toBe(true)
    expect(document.activeElement).toBe(document.body)
    back.focus()
    expect(document.activeElement).toBe(back)
    await setWidth(800)
    expect(back.hidden).toBe(true)
    expect(document.activeElement).toBe(title)
  })

  describe('scroll', () => {
    const values = Array.from({ length: 60 }, (_, index) => `row-${index}`)
    const ROWS = '.list > button { display: block; height: 40px }'

    it('keeps the position of a scrolling List and starts the Detail at its top', async () => {
      const { list, detail, item, back, note } = await setup(300, {
        items: values,
        css: `${ROWS} .list, .detail { height: 200px; overflow: auto }`,
      })
      note.style.height = '2000px'
      list.scrollTop = 1000
      await frames()
      item('row-26').click()
      await frames()
      detail.scrollTop = 500
      await frames()
      back.click()
      await frames()
      expect(list.scrollTop).toBe(1000)
      item('row-26').click()
      await frames()
      expect(detail.scrollTop).toBe(0)
    })

    it('does the same when the page scrolls', async () => {
      const { detail, item, title, back, note } = await setup(300, { items: values, css: ROWS })
      note.style.height = '3000px'
      const row = item('row-30')
      window.scrollTo(0, 1100)
      await frames()
      row.focus({ preventScroll: true })
      row.click()
      await frames()
      expect(document.activeElement).toBe(title)
      expect(Math.abs(detail.getBoundingClientRect().top)).toBeLessThan(1)
      window.scrollTo(0, 2000)
      await frames()
      back.click()
      await frames()
      expect(window.scrollY).toBe(1100)
    })

    it('shows the Item of a list that was never seen', async () => {
      const { item, back, input } = await setup(300, {
        items: values,
        css: ROWS,
        options: { defaultValue: 'row-50' },
      })
      input.focus()
      back.click()
      await frames()
      const row = item('row-50')
      expect(document.activeElement).toBe(row)
      expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
      expect(row.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    })
  })

  it.each([{ defaultSeen: true }, { defaultSeen: false }])(
    'leaves the page under a reader outside alone, the list seen before $defaultSeen',
    async ({ defaultSeen }) => {
      const { note, update } = await setup(300, {
        css: '.list { height: 3000px }',
        options: { value: defaultSeen ? null : 'a' },
      })
      note.style.height = '3000px'
      const outside = document.createElement('input')
      outside.style.cssText = 'position: fixed; top: 0'
      document.body.append(outside)
      outside.focus()
      window.scrollTo(0, 700)
      await frames()
      expect(window.scrollY).toBe(700)
      update({ value: defaultSeen ? 'a' : null })
      await frames()
      expect(window.scrollY).toBe(700)
      update({ value: defaultSeen ? null : 'a' })
      await frames()
      expect(window.scrollY).toBe(700)
      expect(document.activeElement).toBe(outside)
    },
  )

  describe('with a Splitter', () => {
    it.each([
      { name: 'percent', props: { defaultSize: 30 }, share: 0.3 },
      { name: 'px and limits', props: { defaultSize: '240px', minSize: '200px' }, share: 0.3 },
    ])('keeps its sizes in $name through a stacked layout', async ({ props, share }) => {
      addStyle(
        '.box { container-type: inline-size } @container (max-width: 400px) {' +
          ".pair[data-view='list'] > .detail, .pair[data-view='detail'] > .list, .pair > .line { display: none }" +
          '.pair > .list, .pair > .detail { min-width: 0 !important; max-width: none !important } }',
      )
      const box = document.createElement('div')
      box.className = 'box'
      box.style.width = '800px'
      document.body.append(box)
      const onValueChange = vi.fn()
      const create = (primitive: unknown, options = {}) =>
        k.kernel.createInstance(primitive as never, { host: k.testHost.host(), options }) as never
      const split = create(splitter.splitterPrimitive, { onValueChange })
      const pair = create(module.listDetailPrimitive, { value: null })
      const part = (slot: string, given: Record<string, unknown>, className: string) => {
        const mounted = mount(split, slot, { tag: 'div', props: given, container: () => box })
        cleanups.push(mounted.unmount)
        mounted.element.className = className
        return mounted.element
      }
      const list = part('panel', { key: 'list', 'aria-label': 'List', ...props }, 'list')
      const line = part('separator', { key: 'line' }, 'line')
      const detail = part('panel', { key: 'detail' }, 'detail')
      const root = part('root', {}, 'pair')
      root.append(list, line, detail)
      root.dataset.view = 'list'
      for (const [slot, element] of Object.entries({ list, detail, root })) {
        cleanups.push(bindPart(pair, slot, element))
      }
      await frames()
      const measure = () => list.getBoundingClientRect().width / 800
      expect(measure()).toBeCloseTo(share, 1)
      const width = list.getBoundingClientRect().width
      const flex = list.style.flex
      onValueChange.mockClear()
      line.focus()
      expect(document.activeElement).toBe(line)
      box.style.width = '300px'
      await frames()
      expect(list.getBoundingClientRect().width).toBe(300)
      expect(document.activeElement).toBe(list)
      box.style.width = '800px'
      await frames()
      expect(list.getBoundingClientRect().width).toBe(width)
      expect(list.style.flex).toBe(flex)
    })
  })
})
