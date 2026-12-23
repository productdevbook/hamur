import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderPart } from './render-part'
import { loadSearchHighlight, renderSearchHighlight } from './search-highlight-fixture'
import type { LoadedSearchHighlight } from './search-highlight-fixture'

const frames = async (count = 4) => {
  for (let index = 0; index < count; index += 1) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
    })
  }
}
const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

interface Registry {
  highlights: Map<string, Set<Range> & { priority: number }>
}
const marks = (name = 'search-highlight') =>
  Array.from((CSS as unknown as Registry).highlights.get(name) ?? [])
const current = () => marks('search-highlight-current')[0]

describe.skipIf(typeof document === 'undefined')('SearchHighlight in a browser', () => {
  let s: LoadedSearchHighlight
  let collapsible: typeof import('../src/collapsible')
  let accordion: typeof import('../src/accordion')
  let tree: typeof import('../src/tree')
  let virtualizer: typeof import('../src/virtualizer')
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSearchHighlight(loadKernel)
    collapsible = await import('../src/collapsible')
    accordion = await import('../src/accordion')
    tree = await import('../src/tree')
    virtualizer = await import('../src/virtualizer')
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    window.scrollTo(0, 0)
  })

  const render = (html = '', options: Record<string, unknown> = {}) => {
    const rendered = renderSearchHighlight(s, html, options)
    cleanups.push(rendered.unmount)
    return rendered
  }
  const part = (
    instance: unknown,
    slot: string,
    parent: Element,
    { tag = 'div', props = {} as Record<string, unknown>, text = '' } = {},
  ) => {
    const element = document.createElement(tag)
    element.textContent = text
    parent.append(element)
    cleanups.push(renderPart(s.bindPart, instance as never, slot, element, props))
    return element
  }
  const space = (height: number) => `<div style="height:${height}px"></div>`
  const isShown = (range: Range, box = { top: 0, bottom: window.innerHeight }) => {
    const rect = range.getBoundingClientRect()
    return rect.height > 0 && rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1
  }

  it('registers the ranges as highlights, and paints them', async () => {
    const style = document.createElement('style')
    style.textContent = '::highlight(search-highlight) { background-color: rgb(255, 0, 0) }'
    document.head.append(style)
    cleanups.push(() => style.remove())
    const { input, content, unmount } = render('<p>One <b>c</b>at</p>')
    input.focus()
    await browser.userEvent.keyboard('cat')
    expect(marks().map(String)).toEqual(['cat'])
    expect(
      getComputedStyle(content.querySelector('p')!, '::highlight(search-highlight)')
        .backgroundColor,
    ).toBe('rgb(255, 0, 0)')
    expect(document.activeElement).toBe(input)
    unmount()
    expect((CSS as unknown as Registry).highlights.size).toBe(0)
  })

  it('steps with the keyboard and leaves the focus and the selection', async () => {
    const { input, instance, next } = render('<p>cat cat cat</p>')
    input.focus()
    await browser.userEvent.keyboard('cat{Enter}{Enter}')
    expect(instance.state.index).toBe(2)
    await browser.userEvent.keyboard('{Shift>}{Enter}{/Shift}')
    expect(instance.state.index).toBe(1)
    expect(document.activeElement).toBe(input)
    expect([input.selectionStart, input.selectionEnd]).toEqual([3, 3])
    next.focus()
    await browser.userEvent.keyboard('{Enter}')
    expect(instance.state.index).toBe(2)
    expect(document.activeElement).toBe(next)
  })

  it('scrolls every box around the match, clear of the inset', async () => {
    const { type, press, content } = render(
      `<p>cat</p>${space(2000)}<section style="height:200px;overflow:auto">${space(900)}<p>cat</p>${space(900)}</section>${space(2000)}<p>cat</p>${space(2000)}`,
      { scrollInsetBlock: 60 },
    )
    document.documentElement.style.scrollBehavior = 'smooth'
    cleanups.push(() => document.documentElement.style.removeProperty('scroll-behavior'))
    type('cat')
    expect(window.scrollY).toBe(0)
    press('Enter')
    const section = content.querySelector('section')!
    const box = section.getBoundingClientRect()
    expect(section.scrollTop).toBeGreaterThan(0)
    expect(isShown(current(), { top: box.top + 60, bottom: box.bottom - 60 })).toBe(true)
    expect(isShown(current(), { top: 60, bottom: window.innerHeight - 60 })).toBe(true)
    press('Enter')
    expect(isShown(current(), { top: 60, bottom: window.innerHeight - 60 })).toBe(true)
  })

  it('does not scroll to a match in view, and to the edge for one partly in view', () => {
    const { type, press, content } = render(`<p>cat</p><p>cat</p>${space(3000)}`)
    type('cat')
    press('Enter')
    expect(window.scrollY).toBe(0)
    const last = content.querySelectorAll('p')[1]
    window.scrollTo(0, last.getBoundingClientRect().top + 8)
    expect(isShown(current())).toBe(false)
    press('Enter', { shiftKey: true })
    press('Enter')
    expect(isShown(current())).toBe(true)
  })

  it('moves a match out from under a sticky bar', () => {
    const { type, press, content } = render(`${space(3000)}<p>cat</p><p>cat</p>${space(3000)}`, {
      scrollInsetBlock: 60,
    })
    type('cat')
    const last = content.querySelectorAll('p')[1]
    window.scrollTo(0, window.scrollY + last.getBoundingClientRect().top - 20)
    expect(isShown(current(), { top: 0, bottom: 60 })).toBe(false)
    press('Enter')
    expect(isShown(current(), { top: 60, bottom: window.innerHeight - 60 })).toBe(true)
  })

  it('scrolls again once what was opened has grown', async () => {
    const { type, press, content } = render(
      `<p>cat</p>${space(2000)}<div hidden="until-found" style="overflow:hidden">${space(1500)}<p>cat</p>${space(300)}</div>`,
    )
    const panel = content.querySelector<HTMLElement>('[hidden]')!
    panel.addEventListener('beforematch', () => {
      panel.animate([{ height: '0px' }, { height: '1850px' }], { duration: 200 })
    })
    type('cat')
    press('Enter')
    await frames(3)
    expect(isShown(current())).toBe(false)
    await wait(400)
    expect(isShown(current())).toBe(true)
  })

  it('picks the first match in view while typing', async () => {
    const lines = Array.from({ length: 200 }, (_, index) => `<p>cat ${index}</p>`).join('')
    const { type, content, instance, search } = render(lines)
    search.style.cssText = 'position:fixed;top:0;right:0'
    window.scrollTo(0, content.children[50].getBoundingClientRect().top - 1)
    const top = window.scrollY
    type('cat')
    expect(instance.state.index).toBe(50)
    expect(window.scrollY).toBe(top)
  })

  it('opens a details and a Collapsible around the match', async () => {
    const { type, press, content, instance } = render(
      `<p>cat</p>${space(2000)}<details><summary>More</summary><p>cat</p></details>`,
    )
    const panel = s.kernel.createInstance(collapsible.collapsiblePrimitive, {
      host: s.testHost.host(),
      options: {},
    })
    const root = part(panel, 'root', content)
    part(panel, 'trigger', root, { tag: 'button', text: 'Open' })
    const element = part(panel, 'panel', root, { props: { hiddenUntilFound: true }, text: 'cat' })
    await frames()
    expect(element.getAttribute('hidden')).toBe('until-found')
    type('cat')
    expect(instance.state.count).toBe(3)
    press('Enter')
    await frames()
    expect(content.querySelector('details')!.open).toBe(true)
    expect(isShown(current())).toBe(true)
    expect(panel.state.open).toBe(false)
    press('Enter')
    await frames()
    expect(panel.state.open).toBe(true)
    expect(element.hasAttribute('hidden')).toBe(false)
    expect(current().startContainer.parentElement).toBe(element)
    expect(isShown(current())).toBe(true)
  })

  it('leaves a match folded when the open is canceled', async () => {
    const { type, press, content, instance } = render(`<p>cat</p>${space(3000)}`)
    const panel = s.kernel.createInstance(collapsible.collapsiblePrimitive, {
      host: s.testHost.host(),
      options: { onOpenChange: (_: boolean, details: { cancel(): void }) => details.cancel() },
    })
    const element = part(panel, 'panel', content, {
      props: { hiddenUntilFound: true },
      text: 'cat',
    })
    await frames()
    type('cat')
    press('Enter')
    await wait(50)
    await frames()
    expect(element.getAttribute('hidden')).toBe('until-found')
    expect(instance.state).toMatchObject({ index: 1, count: 2 })
    expect(window.scrollY).toBe(0)
    press('Enter')
    expect(instance.state.index).toBe(0)
  })

  it('shows the match in an Accordion once its panel has grown', async () => {
    const style = document.createElement('style')
    style.textContent =
      '.panel{overflow:hidden;height:var(--accordion-panel-height);transition:height 200ms}' +
      '.panel[data-starting-style],.panel[data-ending-style]{height:0}'
    document.head.append(style)
    cleanups.push(() => style.remove())
    const { type, press, content } = render(`<p>cat</p>${space(2000)}`)
    const root = s.kernel.createInstance(accordion.accordionPrimitive, {
      host: s.testHost.host(),
      options: { hiddenUntilFound: true } as never,
    })
    const list = part(root, 'root', content)
    const item = s.kernel.createInstance(accordion.accordionItemPrimitive, {
      host: s.testHost.host(),
      options: { root, value: 'a' } as never,
    })
    const box = part(item, 'root', list)
    part(item, 'trigger', box, { tag: 'button', text: 'Open' })
    const panel = part(item, 'panel', box)
    panel.className = 'panel'
    panel.innerHTML = `${space(1500)}<p>cat</p>${space(300)}`
    await frames()
    expect(panel.getAttribute('hidden')).toBe('until-found')
    type('cat')
    press('Enter')
    await wait(400)
    await frames()
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(panel.offsetHeight).toBeGreaterThan(1700)
    expect(isShown(current())).toBe(true)
  })

  it('expands the Tree item whose group holds the match', async () => {
    const { type, press, content } = render('<p>cat</p>')
    const instance = s.kernel.createInstance(tree.treePrimitive, {
      host: s.testHost.host(),
      options: { defaultExpanded: [] } as never,
    })
    const root = part(instance, 'root', content, { props: { 'aria-label': 'Files' } })
    part(instance, 'item', root, { props: { key: 'a', value: 'a', parent: null, level: 1 } })
    const row = { key: 'a', value: 'a', level: 1, active: false, contentId: '' }
    cleanups.push(
      (instance.api as unknown as { registerGroup(key: string): () => void }).registerGroup('a'),
    )
    const group = s.kernel.createInstance(tree.treeGroupPrimitive, {
      host: s.testHost.host(),
      options: { root: instance, row } as never,
    })
    const panel = part(group, 'panel', root, { props: { hiddenUntilFound: true }, text: 'cat' })
    await frames()
    expect(panel.getAttribute('hidden')).toBe('until-found')
    type('cat')
    press('Enter')
    await wait(50)
    await frames()
    expect(instance.state.expanded).toEqual(['a'])
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(isShown(current())).toBe(true)
  })

  it('steps to a row of a Virtualizer that is not rendered, and back', async () => {
    const texts = Array.from({ length: 10000 }, (_, index) =>
      index % 2500 === 10 ? `row ${index} cat and cat` : `row ${index}`,
    )
    const { type, press, content, instance } = render('', {
      source: {
        count: texts.length,
        getText: (index: number) => texts[index],
        scrollToIndex: (index: number) => controller.scrollToIndex(index),
      },
    })
    const viewport = document.createElement('div')
    viewport.style.cssText = 'height:300px;overflow:auto;position:relative'
    const inner = document.createElement('div')
    inner.style.position = 'relative'
    viewport.append(inner)
    content.append(viewport)
    const params = {
      collection: texts.map((_, index) => index),
      groupSizes: null,
      layout: 'list',
      orientation: 'vertical',
      columns: 1,
      estimatedItemSize: 30,
      estimatedColumnWidth: 120,
      activeItem: null,
      keepMounted: [],
      setSize: texts.length,
      itemAria: 'none',
      anchor: 'start',
      scrollElement: viewport,
      direction: 'ltr',
      initialItemCount: 15,
      enabled: true,
      endReachedThreshold: 0,
      startReachedThreshold: 0,
    }
    const controller = new virtualizer.VirtualizerController(() => params as never)
    const rows = new Map<string, HTMLElement>()
    const draw = () => {
      const snapshot = controller.getRenderSnapshot()
      inner.style.height = `${snapshot.spacerSize}px`
      const shown = new Set<string>()
      for (const row of snapshot.sections.flatMap((section) => section.rows)) {
        shown.add(row.key)
        let element = rows.get(row.key)
        if (!element) {
          element = document.createElement('div')
          element.dataset.index = String(row.index)
          element.textContent = texts[row.index]
          element.style.cssText = 'position:absolute;left:0;right:0;height:24px'
          inner.append(element)
          rows.set(row.key, element)
          controller.measureRef(row.key)(element)
        }
        element.style.top = `${controller.getItemMetrics(row.index)!.offset}px`
      }
      for (const [key, element] of rows) {
        if (shown.has(key)) continue
        controller.measureRef(key)(null)
        element.remove()
        rows.delete(key)
      }
    }
    const stop = controller.subscribe(draw)
    cleanups.push(() => {
      stop()
      controller.dispose()
    })
    draw()
    controller.mount(inner)
    controller.sync()
    await frames(6)
    const rowOf = () =>
      Number(
        current()?.startContainer.parentElement!.closest<HTMLElement>('[data-index]')!.dataset
          .index,
      )
    const box = () => {
      const rect = viewport.getBoundingClientRect()
      return { top: rect.top, bottom: rect.bottom }
    }
    type('cat')
    expect(instance.state).toMatchObject({ count: 8, index: 0 })
    press('Enter')
    press('Enter')
    await wait(300)
    expect(instance.state.index).toBe(2)
    expect(rowOf()).toBe(2510)
    expect(isShown(current(), box())).toBe(true)
    press('Enter')
    await wait(100)
    expect(rowOf()).toBe(2510)
    expect(current().startOffset).toBeGreaterThan(10)
    press('Enter', { shiftKey: true })
    press('Enter', { shiftKey: true })
    await wait(300)
    expect(instance.state.index).toBe(1)
    expect(rowOf()).toBe(10)
    expect(isShown(current(), box())).toBe(true)
    expect(marks().length).toBeLessThan(8)
  })

  describe('a reader who scrolls while a match is on its way', () => {
    const rows = ['cat', ...Array.from({ length: 20 }, (_, index) => `row ${index}`), 'cat']
    const renderRows = () => {
      const rendered = render(`<div data-index="0">cat</div>${space(4000)}`, {
        source: {
          count: rows.length,
          getText: (index: number) => rows[index],
          scrollToIndex() {},
        },
      })
      rendered.type('cat')
      rendered.press('Enter')
      return {
        ...rendered,
        show() {
          const row = document.createElement('div')
          row.dataset.index = '21'
          row.textContent = 'cat'
          rendered.content.append(row)
        },
      }
    }

    it('is taken to the row when they do not scroll', async () => {
      const { show, content } = renderRows()
      await frames(2)
      content.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
      show()
      await frames()
      expect(window.scrollY).toBeGreaterThan(3000)
    })

    it.each([
      { name: 'the wheel', event: () => new WheelEvent('wheel', { bubbles: true, deltaY: 1 }) },
      { name: 'a finger', event: () => new Event('touchmove', { bubbles: true }) },
      { name: 'the scrollbar', event: () => new PointerEvent('pointerdown', { bubbles: true }) },
      {
        name: 'a key',
        event: () => new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }),
      },
    ])('is left where $name took them', async ({ event }) => {
      const { show, content, instance } = renderRows()
      await frames(2)
      content.dispatchEvent(event())
      show()
      await frames()
      expect(window.scrollY).toBe(0)
      expect(instance.state.index).toBe(1)
      expect(current().startContainer.parentElement!.dataset.index).toBe('21')
    })

    it('is left where they are while a fold opens', async () => {
      const { type, press, content } = render(
        `<p>cat</p>${space(3000)}<details><summary>s</summary>cat</details>`,
      )
      type('cat')
      press('Enter')
      content.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 1 }))
      await wait(50)
      await frames()
      expect(content.querySelector('details')!.open).toBe(true)
      expect(window.scrollY).toBe(0)
    })
  })

  it('searches a long document in a frame or two', () => {
    const { type, instance } = render(
      Array.from({ length: 5000 }, (_, index) => `<p>line <b>${index}</b> of the log</p>`).join(''),
    )
    type('log')
    expect(instance.state).toMatchObject({ count: 1000, limited: true })
  })
})
