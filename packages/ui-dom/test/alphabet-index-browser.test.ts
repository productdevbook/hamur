import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'

const LETTERS = Array.from({ length: 12 }, (_, index) => String.fromCharCode(65 + index))
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const settle = async () => {
  for (let index = 0; index < 20; index += 1) await frame()
}

describe.skipIf(typeof document === 'undefined')('AlphabetIndex in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/alphabet-index')
  let virtualizer: typeof import('../src/virtualizer')
  let mount: typeof import('./primitive/mount').mount
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/alphabet-index')
    virtualizer = await import('../src/virtualizer')
    mount = (await import('./primitive/mount')).mount
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    document.documentElement.removeAttribute('style')
    window.scrollTo(0, 0)
  })

  const box = (style: string, parent: Element = document.body) => {
    const element = document.createElement('div')
    element.style.cssText = style
    parent.append(element)
    return element
  }

  /** Sections of 400px in `scroller`, the last one short, and the strip fixed on the page. */
  const render = (scroller: HTMLElement, { sections = true } = {}) => {
    const changes: [string | null, string][] = []
    const instance = k.kernel.createInstance(module.alphabetIndexPrimitive, {
      host: k.testHost.host(),
      options: {
        onValueChange: (value: string | null, { reason }: { reason: string }) =>
          changes.push([value, reason]),
      },
    })
    const part = (...args: Parameters<typeof mount>) => {
      const mounted = mount(...args)
      cleanups.push(mounted.unmount)
      return mounted.element as HTMLElement
    }
    const root = part(instance, 'root', { tag: 'div', container: () => scroller })
    const headings: Record<string, HTMLElement> = {}
    for (const value of sections ? LETTERS : []) {
      const section = part(instance, 'section', {
        tag: 'div',
        props: { value },
        container: () => root,
      })
      const isLast = value === LETTERS.at(-1)
      section.style.cssText = `height:${isLast ? 60 : 400}px;overflow:clip`
      section.innerHTML = `<h2 style="margin:0">${value}</h2><button>${value} name</button>`
      headings[value] = section
    }
    const list = part(instance, 'list', { tag: 'div', container: () => root })
    list.style.cssText =
      'position:fixed;top:10px;right:0;width:24px;display:grid;touch-action:none;user-select:none'
    const items: Record<string, HTMLElement> = {}
    for (const value of LETTERS) {
      const item = part(instance, 'item', {
        tag: 'button',
        props: { value },
        container: () => list,
      })
      item.style.cssText = 'height:20px;padding:0;border:0'
      item.textContent = value
      items[value] = item
    }
    return { instance, root, list, items, headings, changes }
  }

  const active = (items: Record<string, HTMLElement>) =>
    LETTERS.filter((letter) => items[letter].getAttribute('aria-current') === 'true')

  it('lands under the scroll padding of an element, and scrolls nothing around it', async () => {
    const outer = box('height:300px;overflow:auto')
    box('height:100px', outer)
    const scroller = box(
      'height:250px;overflow:auto;scroll-padding-top:40px;scroll-behavior:smooth;border-top:5px solid',
      outer,
    )
    box('height:900px', outer)
    box('height:3000px')
    const { items, headings } = render(scroller)
    headings.D.style.scrollMarginTop = '7px'
    await settle()
    await browser.userEvent.click(items.D)
    await settle()
    const port = scroller.getBoundingClientRect().top + scroller.clientTop
    expect(headings.D.getBoundingClientRect().top - port).toBeCloseTo(47, 0)
    expect(active(items)).toEqual(['D'])
    expect(outer.scrollTop).toBe(0)
    expect(window.scrollY).toBe(0)
    expect(document.activeElement).toBe(document.body)
  })

  it('lands under the scroll padding of the page', async () => {
    document.documentElement.style.cssText = 'scroll-padding-top:50px;scroll-behavior:smooth'
    const { items, headings, changes } = render(box(''))
    await settle()
    await browser.userEvent.click(items.E)
    await settle()
    expect(headings.E.getBoundingClientRect().top).toBeCloseTo(50, 0)
    expect(changes.at(-1)).toEqual(['E', 'item-press'])
  })

  it('holds the letter of a short last section until the reader scrolls', async () => {
    const scroller = box('height:300px;overflow:auto')
    const { items } = render(scroller)
    await settle()
    await browser.userEvent.click(items.L)
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(scroller.scrollTop).toBe(scroller.scrollHeight - scroller.clientHeight)
    expect(active(items)).toEqual(['L'])
    scroller.scrollTop = 0
    await settle()
    expect(active(items)).toEqual(['A'])
  })

  it('moves the focus by key, so that the next Tab is in the section', async () => {
    const scroller = box('height:300px;overflow:auto')
    const { items, headings, changes } = render(scroller)
    await settle()
    items.A.focus()
    await browser.userEvent.keyboard('{ArrowDown}{ArrowDown}')
    expect(document.activeElement).toBe(items.C)
    expect(scroller.scrollTop).toBe(0)
    await browser.userEvent.keyboard('{Enter}')
    expect(document.activeElement).toBe(headings.C)
    expect(changes.at(-1)).toEqual(['C', 'keyboard'])
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(headings.C.querySelector('button'))
    items.F.focus()
    await browser.userEvent.keyboard(' ')
    expect(document.activeElement).toBe(headings.F)
    await settle()
    expect(scroller.scrollTop).toBe(2000)
  })

  it('scrubs with a real pointer, and the click after it does nothing', async () => {
    const scroller = box('height:300px;overflow:auto')
    const { items, list, changes } = render(scroller)
    await settle()
    const seen: number[] = []
    list.addEventListener('pointerdown', () => seen.push(scroller.scrollTop))
    await browser.userEvent.dragAndDrop(items.B, items.H)
    await settle()
    expect(seen).toEqual([0])
    expect(changes.at(-1)).toEqual(['H', 'scrub'])
    expect(scroller.scrollTop).toBe(2800)
    expect(list.hasAttribute('data-scrubbing')).toBe(false)
    expect(document.activeElement).toBe(document.body)
  })

  /** A strip beside a grouped Virtualizer that draws as a keyed renderer does. */
  const renderVirtual = async (
    scroller: HTMLElement,
    { sizes = LETTERS.map(() => 20), before = 0, after = 0 } = {},
  ) => {
    const { root, ...rendered } = render(scroller, { sections: false })
    if (before) box(`height:${before}px`, root)
    const element = box('', root)
    if (after) box(`height:${after}px`, root)
    const spacer = box('position:relative', element)
    const layer = box('position:absolute;inset:0 0 auto', spacer)
    const total = sizes.reduce((sum, size) => sum + size, 0)
    const params = {
      collection: Array.from({ length: total }, (_, index) => index),
      groupSizes: sizes,
      getGroupKey: (group: number) => LETTERS[group],
      layout: 'list',
      orientation: 'vertical',
      columns: 1,
      estimatedItemSize: 24,
      estimatedColumnWidth: 120,
      activeItem: null,
      keepMounted: [],
      setSize: total,
      itemAria: 'set',
      anchor: 'start',
      scrollElement: null,
      direction: 'ltr',
      initialItemCount: 10,
      enabled: true,
      endReachedThreshold: 0,
      startReachedThreshold: 0,
    } as unknown as import('../src/virtualizer').VirtualizerControllerParams
    const controller = new virtualizer.VirtualizerController(() => params)
    interface Drawn {
      readonly element: HTMLElement
      release(): void
    }
    const drawn = new Map<string, Drawn>()
    // As a keyed renderer draws: an element that stays is never moved, so it keeps the focus.
    const draw = () => {
      const { sections, totalSize, windowOffset } = controller.getRenderSnapshot()
      spacer.style.height = `${totalSize}px`
      layer.style.transform = `translateY(${windowOffset}px)`
      const groups = sections.map((section) => {
        const letter = LETTERS[section.group]
        const header = { key: section.headerKey!, height: 37, text: letter }
        const rows = section.rows.map(({ key, index }) => ({
          key,
          height: 30 + (index % 3) * 9,
          text: `${letter} ${index}`,
        }))
        return {
          key: section.key,
          rows: section.header === 'shown' ? [header, ...rows] : rows,
        }
      })
      const kept = new Set(
        groups.flatMap(({ key, rows }) => [`group ${key}`, ...rows.map((row) => row.key)]),
      )
      for (const [key, node] of drawn) {
        if (kept.has(key)) continue
        node.release()
        node.element.remove()
        drawn.delete(key)
      }
      const place = (key: string, parent: Element, at: number, make: () => Drawn) => {
        const node = drawn.get(key) ?? make()
        drawn.set(key, node)
        if (parent.children[at] !== node.element) {
          parent.insertBefore(node.element, parent.children[at] ?? null)
        }
        return node.element
      }
      groups.forEach(({ key, rows }, at) => {
        const wrapper = place(`group ${key}`, layer, at, () => {
          const element = document.createElement('div')
          return { element, release: controller.bindGroup(key, element) }
        })
        rows.forEach(({ key: rowKey, height, text }, index) =>
          place(rowKey, wrapper, index, () => {
            const element = document.createElement('div')
            element.style.height = `${height}px`
            element.textContent = text
            controller.measureRef(rowKey)(element)
            return { element, release: () => controller.measureRef(rowKey)(null) }
          }),
        )
      })
    }
    const stop = controller.subscribe(draw)
    cleanups.push(() => {
      stop()
      controller.dispose()
    })
    draw()
    controller.mount(element)
    controller.sync()
    await settle()
    const header = (letter: string) => drawn.get(controller.getHeaderKey(LETTERS.indexOf(letter)))
    const distance = (letter: string) =>
      header(letter)!.element.getBoundingClientRect().top - scroller.getBoundingClientRect().top

    return { ...rendered, header, distance }
  }

  it('jumps to a virtualized group that was never mounted, its header under the padding', async () => {
    const scroller = box(
      'height:300px;width:300px;overflow:auto;scroll-padding-top:30px;position:relative',
    )
    const { items, changes, header, distance } = await renderVirtual(scroller)
    expect(changes).toEqual([['A', 'scroll']])
    expect(header('H')).toBe(undefined)
    await browser.userEvent.click(items.H)
    await settle()
    expect(distance('H')).toBeCloseTo(30, 0)
    expect(active(items)).toEqual(['H'])
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(active(items)).toEqual(['H'])

    items.E.focus()
    await browser.userEvent.keyboard('{Enter}')
    await settle()
    expect(distance('E')).toBeCloseTo(30, 0)
    expect(document.activeElement).toBe(header('E')!.element.parentElement)

    scroller.scrollTop += 900
    await settle()
    const [read] = active(items)
    expect(['F', 'G']).toContain(read)
    expect(changes.at(-1)).toEqual([read, 'scroll'])

    await browser.userEvent.dragAndDrop(items.A, items.K)
    await settle()
    expect(distance('K')).toBeCloseTo(30, 0)
    expect(changes.at(-1)).toEqual(['K', 'scrub'])
  })

  it('lands under the padding also at the ends of a virtualized list with content around it', async () => {
    const scroller = box(
      'height:300px;width:300px;overflow:auto;scroll-padding-top:60px;position:relative',
    )
    const { items, distance } = await renderVirtual(scroller, {
      sizes: LETTERS.map((_, index) => (index === LETTERS.length - 1 ? 1 : 20)),
      before: 200,
      after: 600,
    })
    await browser.userEvent.click(items.L)
    await settle()
    expect(distance('L')).toBeCloseTo(60, 0)
    expect(active(items)).toEqual(['L'])
    await browser.userEvent.click(items.A)
    await settle()
    expect(distance('A')).toBeCloseTo(60, 0)
    expect(active(items)).toEqual(['A'])
  })

  it('keeps the focus on a virtualized group that is scrolled away', async () => {
    const scroller = box('height:300px;width:300px;overflow:auto;position:relative')
    const { items, header } = await renderVirtual(scroller)
    items.C.focus()
    await browser.userEvent.keyboard('{Enter}')
    await settle()
    const group = header('C')!.element.parentElement
    expect(document.activeElement).toBe(group)
    scroller.scrollTop += 3000
    await settle()
    expect(header('C')).toBe(undefined)
    expect(document.activeElement).toBe(group)
  })

  it('does nothing for the click after a press that Escape ended', async () => {
    const scroller = box('height:300px;overflow:auto')
    const { items, list } = render(scroller)
    await settle()
    const clicks: Event[] = []
    list.addEventListener('click', (event) => clicks.push(event))
    const escape = () =>
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
    document.addEventListener('pointerdown', escape, { once: true })
    await browser.userEvent.click(items.C)
    await settle()
    expect(clicks).toHaveLength(1)
    expect(scroller.scrollTop).toBe(0)
    await browser.userEvent.click(items.C)
    await settle()
    expect(scroller.scrollTop).toBe(800)
  })
})
