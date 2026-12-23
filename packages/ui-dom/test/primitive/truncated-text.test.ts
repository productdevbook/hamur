// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const isJSDOM = /jsdom/.test(navigator.userAgent)

async function loadTruncatedText() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/truncated-text')
  return { ...k, kernel, ...module }
}

const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0)))
  })

const LONG = 'packages/app/src/components/navigation/Navigation.tsx'

const hover = (element: Element) => {
  element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
  element.dispatchEvent(new MouseEvent('mouseenter'))
  element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
}

const rect = (width: number) => ({ width, height: width ? 20 : 0 }) as DOMRect

const boxed = (style: string) => `<div style="font:16px/1.5 sans-serif;${style}" data-at></div>`

const naturalWidth = (text: string) => {
  const span = document.createElement('span')
  span.style.cssText = 'font:16px/1.5 sans-serif;white-space:nowrap'
  span.textContent = text
  document.body.append(span)
  const { width } = span.getBoundingClientRect()
  span.remove()
  return width
}

const cut = (element: Element) => element.hasAttribute('data-truncated')

/** The start and the end of a middle cut, the runs that are seen and copied. */
const runsOf = (element: Element) => Array.from(element.children[1].children) as HTMLElement[]

// Browsers copy only on a user's gesture, so the event is the one they fire at the selection.
const copied = () => {
  const { startContainer } = getSelection()!.getRangeAt(0)
  const clipboardData = new DataTransfer()
  const event = new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true })
  startContainer.dispatchEvent(event)
  return { text: event.clipboardData!.getData('text/plain'), prevented: event.defaultPrevented }
}

const select = (start: Node, from: number, end: Node, to: number) =>
  getSelection()!.setBaseAndExtent(start, from, end, to)

describe('TruncatedText through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadTruncatedText>>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await loadTruncatedText()
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    getSelection()?.removeAllRanges()
    vi.restoreAllMocks()
  })

  interface Setup {
    text?: string
    tag?: string
    props?: Record<string, unknown>
    /** The markup around the Text; it goes in `[data-at]`, else in the body. */
    around?: string
    popup?: boolean
  }

  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    cleanups.push(mounted.unmount)
    return mounted
  }

  function setup(options: Record<string, unknown> = {}, given: Setup = {}) {
    const { text = LONG, tag = 'span', props = {}, around, popup = true } = given
    const host = document.createElement('div')
    host.innerHTML = around ?? ''
    document.body.append(host)
    const at = host.querySelector('[data-at]') ?? host
    const instance = s.kernel.createInstance(s.truncatedTextPrimitive, {
      host: s.testHost.host(),
      options,
    })
    const middle = options.truncate === 'middle'
    const textPart = part(instance, 'text', {
      tag,
      props: { delay: 0, ...(middle && { text }), ...props },
      container: () => at,
    })
    const element = textPart.element
    const runs = s.getTruncatedTextRuns(instance.options, middle ? { text } : {})
    if (runs) {
      element.append(...s.writeTruncatedTextRuns(runs, () => document.createElement('span')))
    } else {
      element.textContent = text
    }
    const popupElement = () => {
      const portal = part(instance, 'portal', { tag: 'div' }).element
      const positioner = part(instance, 'positioner', { tag: 'div', container: () => portal })
      return part(instance, 'popup', { tag: 'div', container: () => positioner.element }).element
    }
    return {
      instance,
      element,
      host,
      popup: popup ? popupElement() : null,
      unmountText: textPart.unmount,
    }
  }

  describe.runIf(isJSDOM)('with a stubbed layout', () => {
    const restores: (() => void)[] = []
    const widths = new Map<Element, number>()

    class Resizes {
      static made: Resizes[] = []
      observed = new Set<Element>()
      constructor(private callback: (entries: { target: Element }[]) => void) {
        Resizes.made.push(this)
      }
      observe(element: Element) {
        this.observed.add(element)
      }
      unobserve(element: Element) {
        this.observed.delete(element)
      }
      disconnect() {
        this.observed.clear()
      }
      report(elements: Element[]) {
        this.callback(elements.map((target) => ({ target })))
      }
    }

    const stub = (target: object, name: string, descriptor: PropertyDescriptor) => {
      const before = Object.getOwnPropertyDescriptor(target, name)
      Object.defineProperty(target, name, { configurable: true, ...descriptor })
      restores.push(() => {
        if (before) Object.defineProperty(target, name, before)
        else delete (target as Record<string, unknown>)[name]
      })
    }
    const box = (element: Element) => widths.get(element) ?? 0

    beforeEach(() => {
      Resizes.made = []
      widths.clear()
      for (const view of new Set([window, document.defaultView!])) {
        stub(view, 'ResizeObserver', { writable: true, value: Resizes })
      }
      const element = HTMLElement.prototype
      const width = {
        get(this: Element) {
          return Math.round(box(this))
        },
      }
      stub(element, 'clientWidth', width)
      stub(element, 'offsetWidth', width)
      stub(element, 'offsetHeight', {
        get(this: Element) {
          return box(this) ? 20 : 0
        },
      })
      stub(element, 'scrollWidth', {
        get(this: Element) {
          return Math.round(Math.max(box(this), (this.textContent ?? '').length * 10))
        },
      })
      stub(element, 'getBoundingClientRect', {
        writable: true,
        value(this: Element) {
          return rect(box(this))
        },
      })
      stub(Range.prototype, 'getBoundingClientRect', {
        writable: true,
        value(this: Range) {
          return rect(this.toString().length * 10)
        },
      })
    })
    afterEach(() => {
      for (const restore of restores.splice(0).toReversed()) restore()
    })

    const report = async (observer: Resizes, elements: Element[]) => {
      observer.report(elements)
      await new Promise(requestAnimationFrame)
    }

    const size = async (element: Element, width: number) => {
      widths.set(element, width)
      await report(
        Resizes.made.find(({ observed }) => observed.has(element))!,
        [element],
      )
    }

    it("writes nothing in the observer's loop, where a popup that mounts is an error", async () => {
      const { instance, element } = setup({ defaultOpen: true })
      widths.set(element, 100)
      Resizes.made[0].report([element])
      expect(element.hasAttribute('data-truncated')).toBe(false)
      expect(instance.state.open).toBe(false)
      await new Promise(requestAnimationFrame)
      expect(element.hasAttribute('data-truncated')).toBe(true)
      expect(instance.state.open).toBe(true)
    })

    it('observes 100 Texts with one observer and no tooltip, and a hover opens only its own', async () => {
      const added = vi.spyOn(document, 'addEventListener')
      const made = Array.from({ length: 100 }, () => setup({}, { text: LONG }))
      for (const { element } of made) widths.set(element, 100)
      await report(
        Resizes.made[0],
        made.map(({ element }) => element),
      )
      expect(Resizes.made).toHaveLength(1)
      expect(Resizes.made[0].observed.size).toBe(100)
      expect(made.every(({ element }) => element.hasAttribute('data-truncated'))).toBe(true)
      expect(added).toHaveBeenCalledTimes(0)
      expect(made.some(({ instance }) => 'store' in instance.api)).toBe(false)

      hover(made[7].element)
      expect(made[7].instance.state.open).toBe(true)
      expect(made[7].element.hasAttribute('data-popup-open')).toBe(true)
      expect(made.filter(({ instance }) => 'store' in instance.api)).toHaveLength(1)
    })

    it('reads every Text before it writes one', async () => {
      const made = [setup(), setup()]
      await frame()
      const order: string[] = []
      for (const [index, { element }] of made.entries()) {
        widths.set(element, 100)
        element.getBoundingClientRect = () => {
          order.push(`read ${index}`)
          return rect(100)
        }
        const setAttribute = element.setAttribute.bind(element)
        element.setAttribute = (name, value) => {
          if (name === 'data-truncated') order.push(`write ${index}`)
          setAttribute(name, value)
        }
      }
      await report(
        Resizes.made[0],
        made.map(({ element }) => element),
      )
      expect(order).toEqual(['read 0', 'read 1', 'write 0', 'write 1'])
    })

    it('disconnects the observer once the last Text leaves', () => {
      const first = setup()
      const second = setup()
      const [observer] = Resizes.made
      first.unmountText()
      expect(observer.observed.has(first.element)).toBe(false)
      expect(observer.observed.has(second.element)).toBe(true)
      second.unmountText()
      expect(observer.observed.size).toBe(0)
      setup()
      expect(Resizes.made).toHaveLength(2)
    })

    it('has no tab stop and opens nothing while the text fits', async () => {
      const { instance, element } = setup()
      await size(element, 2000)
      hover(element)
      element.dispatchEvent(new FocusEvent('focus'))
      expect(instance.state.open).toBe(false)
      expect(element.hasAttribute('tabindex')).toBe(false)
      expect(element.hasAttribute('data-truncated')).toBe(false)

      await size(element, 100)
      expect(element.getAttribute('tabindex')).toBe('0')
      hover(element)
      expect(instance.state.open).toBe(true)
    })

    it('reports each change once, with what made it', async () => {
      const onTruncatedChange = vi.fn()
      const { element } = setup({ onTruncatedChange })
      await size(element, 100)
      await size(element, 110)
      await size(element, 2000)
      await size(element, 100)
      expect(
        onTruncatedChange.mock.calls.map(([truncated, details]) => [truncated, details.reason]),
      ).toEqual([
        [true, 'initial'],
        [false, 'container-resize'],
        [true, 'container-resize'],
      ])
    })

    it('measures again when the text changes', async () => {
      const { element } = setup({}, { text: 'short' })
      await size(element, 100)
      expect(element.hasAttribute('data-truncated')).toBe(false)
      element.firstChild!.nodeValue = LONG
      await Promise.resolve()
      expect(element.hasAttribute('data-truncated')).toBe(true)
    })

    it.each([
      { name: 'focusable is false', options: { focusable: false }, opens: true },
      { name: 'the tooltip is disabled', options: { disabled: true }, opens: false },
    ])('adds no tab stop while $name, and still marks the cut', async ({ options, opens }) => {
      const { instance, element } = setup(options)
      await size(element, 100)
      expect(element.hasAttribute('data-truncated')).toBe(true)
      expect(element.hasAttribute('tabindex')).toBe(false)
      hover(element)
      expect(instance.state.open).toBe(opens)
    })

    it('follows `focusable` as it changes', async () => {
      const { instance, element } = setup({ focusable: false })
      await size(element, 100)
      expect(element.hasAttribute('tabindex')).toBe(false)
      instance.update({ focusable: true })
      await frame()
      expect(element.getAttribute('tabindex')).toBe('0')
    })

    it.each([
      { name: 'a link', around: '<a href="#a" data-at></a>', stop: null },
      { name: 'a button', around: '<button data-at></button>', stop: null },
      { name: 'an option', around: '<div role="option" data-at></div>', stop: null },
      {
        name: 'a focusable grid cell',
        around: '<div role="gridcell" tabindex="-1" data-at></div>',
        stop: null,
      },
      {
        name: 'a focusable row',
        around: '<div role="row" tabindex="-1"><i data-at></i></div>',
        stop: null,
      },
      {
        name: 'a Link Card',
        around: '<div data-slot="link-card"><i data-at></i></div>',
        stop: null,
      },
      { name: 'a plain cell', around: '<div role="cell" data-at></div>', stop: '0' },
      {
        name: 'a popup that takes focus',
        around: '<div role="dialog" tabindex="-1" data-at></div>',
        stop: '0',
      },
      {
        name: 'a scroll region',
        around: '<div role="region" tabindex="0" data-at></div>',
        stop: '0',
      },
    ])('has the tab stop $stop inside $name', async ({ around, stop }) => {
      const { element } = setup({}, { around })
      await size(element, 100)
      expect(element.hasAttribute('data-truncated')).toBe(true)
      expect(element.getAttribute('tabindex')).toBe(stop)
      await size(element, 101)
      expect(element.getAttribute('tabindex')).toBe(stop)
    })

    it('keeps its tab stop as a cell, which it made focusable itself', async () => {
      const { element } = setup({}, { tag: 'td' })
      await size(element, 100)
      await size(element, 101)
      expect(element.getAttribute('tabindex')).toBe('0')
    })

    it.each(['a', 'button'])(
      'adds no tab stop to a Text rendered as a control (%s)',
      async (tag) => {
        const { element } = setup({}, { tag })
        if (tag === 'a') element.setAttribute('href', '#a')
        await size(element, 100)
        expect(element.hasAttribute('data-truncated')).toBe(true)
        expect(element.hasAttribute('tabindex')).toBe(false)
      },
    )

    it('opens from the focus of the control it is in, and closes on its blur and on Escape', async () => {
      const { instance, element, host } = setup({}, { around: '<a href="#a" data-at></a>' })
      const link = host.querySelector('a')!
      const details: string[] = []
      instance.update({
        onOpenChange: (open: boolean, d: any) => details.push(`${open} ${d.reason}`),
      })
      await size(element, 100)
      link.focus()
      expect(instance.state.open).toBe(true)
      link.blur()
      await frame()
      expect(instance.state.open).toBe(false)
      link.focus()
      expect(instance.state.open).toBe(true)
      link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(instance.state.open).toBe(false)
      expect(document.activeElement).toBe(link)
      expect(details).toEqual([
        'true trigger-focus',
        'false trigger-focus',
        'true trigger-focus',
        'false escape-key',
      ])
    })

    it('stays open when the window loses focus with the control still focused', async () => {
      const { instance, element, host } = setup({}, { around: '<a href="#a" data-at></a>' })
      const link = host.querySelector('a')!
      await size(element, 100)
      link.focus()
      link.dispatchEvent(new FocusEvent('blur'))
      await frame()
      expect(document.activeElement).toBe(link)
      expect(instance.state.open).toBe(true)
    })

    it('stops following the control once the text fits', async () => {
      const { instance, element, host } = setup({}, { around: '<a href="#a" data-at></a>' })
      await size(element, 100)
      await size(element, 2000)
      host.querySelector('a')!.focus()
      expect(instance.state.open).toBe(false)
    })

    it('closes when the text fits, and drops a focused tab stop only on blur', async () => {
      const { instance, element } = setup()
      await frame()
      await size(element, 100)
      element.focus()
      expect(instance.state.open).toBe(true)
      await size(element, 2000)
      expect(instance.state.open).toBe(false)
      expect(element.hasAttribute('data-truncated')).toBe(false)
      await frame()
      expect(document.activeElement).toBe(element)
      expect(element.getAttribute('tabindex')).toBe('0')
      element.blur()
      await frame()
      expect(element.hasAttribute('tabindex')).toBe(false)
    })

    it('opens on the first hover after the text became cut with no report', async () => {
      const { instance, element } = setup()
      await size(element, 100)
      hover(element)
      element.dispatchEvent(new MouseEvent('mouseleave'))
      await size(element, 2000)
      expect(instance.state.open).toBe(false)
      widths.set(element, 100)
      hover(element)
      expect(element.hasAttribute('data-truncated')).toBe(true)
      expect(instance.state.open).toBe(true)
    })

    it('opens on the focus that finds the text cut again', async () => {
      const { instance, element } = setup()
      element.tabIndex = 0
      await size(element, 100)
      hover(element)
      element.dispatchEvent(new MouseEvent('mouseleave'))
      await size(element, 2000)
      element.tabIndex = 0
      widths.set(element, 100)
      element.focus()
      expect(instance.state.open).toBe(true)
    })

    it.each([
      { name: 'open', options: { open: true } },
      { name: 'defaultOpen', options: { defaultOpen: true } },
    ])(
      'shows an initial `$name` once the text is cut, with no change reported',
      async ({ options }) => {
        const onOpenChange = vi.fn()
        const { instance, element, popup } = setup({ ...options, onOpenChange })
        expect(instance.state.open).toBe(false)
        await size(element, 100)
        expect(instance.state.open).toBe(true)
        expect(popup!.isConnected).toBe(true)
        expect(onOpenChange).toHaveBeenCalledTimes(0)
      },
    )

    it('opens a `defaultOpen` Text that first has a box later, and not one that is cut later', async () => {
      const hidden = setup({ defaultOpen: true })
      await size(hidden.element, 0)
      await size(hidden.element, 100)
      expect(hidden.instance.state.open).toBe(true)
      await frame()

      const fits = setup({ defaultOpen: true })
      await size(fits.element, 2000)
      await size(fits.element, 100)
      expect(fits.element.hasAttribute('data-truncated')).toBe(true)
      expect(fits.instance.state.open).toBe(false)
    })

    it('never opens for an `open` on text that fits', async () => {
      const onOpenChange = vi.fn()
      const { instance, element } = setup({
        open: true,
        onOpenChange,
        actionsRef: { current: null },
      })
      await size(element, 2000)
      expect(instance.api).toHaveProperty('store')
      expect(instance.state.open).toBe(false)
      instance.update({ open: true, disableHoverablePopup: true })
      expect(instance.state.open).toBe(false)
      expect(onOpenChange).toHaveBeenCalledTimes(0)
    })

    it('opens when `open` turns true on cut text', async () => {
      const { instance, element } = setup({ open: false })
      await size(element, 100)
      expect(instance.state.open).toBe(false)
      instance.update({ open: true })
      expect(instance.state.open).toBe(true)
      await size(element, 2000)
      expect(instance.state.open).toBe(false)
      instance.update({ open: true, disableHoverablePopup: true })
      expect(instance.state.open).toBe(false)
    })

    it('gives the Popup the whole string and hides it from assistive technology', async () => {
      const { instance, element, popup } = setup()
      await size(element, 100)
      hover(element)
      expect(s.getTruncatedTextPopupText(instance.state)).toBe(LONG)
      expect(popup!.getAttribute('aria-hidden')).toBe('true')
      expect(popup!.hasAttribute('role')).toBe(false)
      expect(element.hasAttribute('aria-describedby')).toBe(false)
      expect(element.hasAttribute('aria-label')).toBe(false)
      expect(element.hasAttribute('title')).toBe(false)
    })

    it('opens one tooltip with every cut string on the focus of a control that holds several', async () => {
      const { host } = setup(
        {},
        { around: '<a href="#a"><i></i><i></i><i></i><i data-at></i></a>' },
      )
      const link = host.querySelector('a')!
      const opens: string[] = []
      const made = ['first', 'second', 'third', 'fits'].map((name, index) => {
        const text = setup(
          {
            disabled: name === 'third',
            onOpenChange: (open: boolean) => opens.push(`${name} ${open}`),
          },
          { text: `${name} long string` },
        )
        link.children[index].append(text.element)
        return text
      })
      const [first, second, third, fits] = made
      for (const { element } of [third, second, first]) await size(element, 100)
      await size(fits.element, 2000)
      expect(made.map(({ element }) => element.hasAttribute('tabindex'))).toEqual(
        made.map(() => false),
      )

      link.focus()
      expect(made.map(({ instance }) => instance.state.open)).toEqual([true, false, false, false])
      expect(s.getTruncatedTextPopupText(first.instance.state)).toBe(
        'first long string · second long string',
      )
      await size(first.element, 101)
      expect(s.getTruncatedTextPopupText(first.instance.state)).toBe(
        'first long string · second long string',
      )
      link.blur()
      await frame()
      expect(opens).toEqual(['first true', 'first false'])

      hover(second.element)
      expect(s.getTruncatedTextPopupText(second.instance.state)).toBe('second long string')
      second.element.dispatchEvent(new MouseEvent('mouseleave'))
      await frame()
      hover(first.element)
      expect(first.instance.state.open).toBe(true)
      expect(s.getTruncatedTextPopupText(first.instance.state)).toBe('first long string')
    })

    it('opens the next cut Text of the control once the first has left', async () => {
      const { host } = setup({}, { around: '<a href="#a"><i data-at></i></a>' })
      const link = host.querySelector('a')!
      const [first, second] = ['first', 'second'].map((text) => {
        const made = setup({}, { text: `${text} long string` })
        link.append(made.element)
        return made
      })
      for (const { element } of [first, second]) await size(element, 100)
      first.unmountText()

      link.focus()

      expect(second.instance.state.open).toBe(true)
      expect(s.getTruncatedTextPopupText(second.instance.state)).toBe('second long string')
    })

    describe('while a control that holds several has focus', () => {
      async function focused(names = ['first', 'second']) {
        const { host } = setup({}, { around: '<a href="#a"><i data-at></i></a>' })
        const link = host.querySelector('a')!
        const made = names.map((name) => {
          const text = setup({}, { text: `${name} long string` })
          link.append(text.element)
          return text
        })
        for (const { element } of made) await size(element, 100)
        link.focus()
        const shows = () =>
          made
            .filter(({ instance }) => instance.state.open)
            .map(({ instance }) => s.getTruncatedTextPopupText(instance.state))
        expect(shows()).toEqual([names.map((name) => `${name} long string`).join(' · ')])
        return { link, made, shows }
      }

      it('shows the new string of any of them, and not one that fits', async () => {
        const { made, shows } = await focused()
        made[1].element.firstChild!.nodeValue = 'other long string'
        await frame()
        expect(shows()).toEqual(['first long string · other long string'])
        await size(made[1].element, 2000)
        expect(shows()).toEqual(['first long string'])
        await size(made[1].element, 100)
        expect(shows()).toEqual(['first long string · other long string'])
      })

      it('drops the string of one that leaves', async () => {
        const { made, shows } = await focused()
        made[1].unmountText()
        await frame()
        expect(shows()).toEqual(['first long string'])
      })

      it.each([
        { name: 'fits', end: (text: ReturnType<typeof setup>) => size(text.element, 2000) },
        { name: 'leaves', end: async (text: ReturnType<typeof setup>) => text.unmountText() },
      ])('hands the tooltip to the next once the first $name', async ({ end }) => {
        const { link, made, shows } = await focused(['first', 'second', 'third'])
        await end(made[0])
        await frame()
        expect(made[1].instance.state.open).toBe(true)
        expect(s.getTruncatedTextPopupText(made[1].instance.state)).toBe(
          'second long string · third long string',
        )
        expect(made[2].instance.state.open).toBe(false)
        link.blur()
        await frame()
        expect(made[1].instance.state.open).toBe(false)
        expect(shows()).not.toContain('second long string · third long string')
      })

      it('hands the tooltip to one that takes the place of all, and not after focus has left', async () => {
        const { link, made } = await focused(['first'])
        const replace = async (blur: boolean) => {
          made.at(-1)!.unmountText()
          await frame()
          if (blur) link.blur()
          const text = setup({}, { text: 'new long string' })
          link.append(text.element)
          made.push(text)
          await size(text.element, 100)
          return text.instance.state.open
        }
        expect(await replace(false)).toBe(true)
        expect(await replace(true)).toBe(false)
      })

      it('opens none that stops being cut in the same measurement', async () => {
        const { made } = await focused()
        const opened = vi.fn()
        made[1].instance.update({ onOpenChange: opened })
        for (const { element } of made) widths.set(element, 2000)
        await report(
          Resizes.made[0],
          made.map(({ element }) => element),
        )
        await frame()
        expect(made.map(({ instance }) => instance.state.open)).toEqual([false, false])
        expect(opened).toHaveBeenCalledTimes(0)
      })

      it('opens no other once Escape has closed the tooltip', async () => {
        const { link, made, shows } = await focused()
        link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        expect(shows()).toEqual([])
        await size(made[0].element, 2000)
        await frame()
        expect(shows()).toEqual([])
      })
    })

    it('opens from the focus of a control whose text became cut with no report', async () => {
      const { instance, element, host } = setup({}, { around: '<a href="#a" data-at></a>' })
      await size(element, 2000)
      widths.set(element, 100)
      host.querySelector('a')!.focus()
      expect(cut(element)).toBe(true)
      expect(instance.state.open).toBe(true)
    })

    it('writes nothing for a Text that a change handler removed', async () => {
      const second = setup({ onTruncatedChange: () => removed() })
      const removed = vi.fn()
      const first = setup({ onTruncatedChange: () => second.unmountText() })
      for (const { element } of [first, second]) widths.set(element, 100)
      await report(Resizes.made[0], [first.element, second.element])
      expect(cut(first.element)).toBe(true)
      expect(second.instance.state.truncated).toBe(false)
      expect(removed).toHaveBeenCalledTimes(0)
    })

    it('measures the start of a middle cut alone', async () => {
      const { element } = setup({ truncate: 'middle' })
      const start = runsOf(element)[0]
      widths.set(start, 2000)
      await size(element, 100)
      expect(element.hasAttribute('data-truncated')).toBe(false)
      widths.set(start, 50)
      await size(element, 100)
      expect(element.hasAttribute('data-truncated')).toBe(true)
    })

    it('warns about a style that cannot cut and a middle cut with no string', async () => {
      const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { element } = setup({}, { props: {} })
      element.style.whiteSpace = 'normal'
      await frame()
      expect(warned.mock.calls.flat().join()).toContain('cannot cut its text')
      const other = setup({ truncate: 'middle' }, { props: { text: undefined } })
      await frame()
      expect(warned.mock.calls.flat().join()).toContain('needs a string')
      expect(other.element.getAttribute('style')).toContain('ellipsis')
    })
  })

  it('renders the whole string, uncut and with no tab stop, on a server', () => {
    const instance = s.kernel.createInstance(s.truncatedTextPrimitive, {
      host: s.testHost.host('server'),
      options: { truncate: 'middle', defaultOpen: true },
    })
    const { attrs } = s.testHost.render(instance, 'text', { text: LONG }).result
    expect(attrs.style).toContain('display: flex')
    expect(attrs.dir).toBe('auto')
    expect(attrs['data-truncated']).toBeUndefined()
    expect(attrs.tabindex).toBeUndefined()
    expect(instance.state.mounted).toBe(false)
    const runs = s.getTruncatedTextRuns(instance.options, { text: LONG })!
    const [whole, shown] = runs
    expect(whole).toMatchObject({ name: 'whole', content: LONG, hidden: false })
    expect(shown).toMatchObject({
      hidden: true,
      content: [{ content: LONG.slice(0, -8) }, { content: 'tion.tsx' }],
    })
    expect(runs.slice(1).every((run) => run.hidden)).toBe(true)
  })

  describe.skipIf(isJSDOM)('with a real layout', () => {
    it.each([
      { delta: -40, truncated: true },
      { delta: -0.5, truncated: true },
      { delta: 0, truncated: false },
      { delta: 0.4, truncated: false },
      { delta: 40, truncated: false },
    ])('is cut: $truncated in a box $delta px off its width', async ({ delta, truncated }) => {
      const width = naturalWidth(LONG) + delta
      const { element } = setup({}, { around: boxed(`width:${width}px`) })
      await frame()
      expect(cut(element)).toBe(truncated)
    })

    it.each([
      { name: 'scaled', style: 'transform:scale(0.7)' },
      { name: 'zoomed', style: 'zoom:0.9' },
      { name: 'rotated', style: 'transform:rotate(90deg)' },
      { name: 'right to left', style: 'direction:rtl' },
    ])('tells a cut from a fit in a $name ancestor', async ({ style }) => {
      const width = naturalWidth(LONG)
      const wide = setup({}, { around: boxed(`width:${width + 2}px;${style}`) })
      const narrow = setup({}, { around: boxed(`width:${width - 20}px;${style}`) })
      await frame()
      expect(cut(wide.element)).toBe(false)
      expect(cut(narrow.element)).toBe(true)
    })

    it.each([
      { words: 2, truncated: false },
      { words: 30, truncated: true },
    ])('clamps two lines of $words words, cut: $truncated', async ({ words, truncated }) => {
      const { element } = setup(
        { lines: 2 },
        { text: 'gypsy '.repeat(words), around: boxed('width:200px;line-height:0.9') },
      )
      await frame()
      expect(cut(element)).toBe(truncated)
    })

    it('wraps clamped lines where the text around does not wrap', async () => {
      const { element } = setup(
        { lines: 2 },
        { text: 'gypsy '.repeat(30), around: boxed('width:200px;white-space:nowrap') },
      )
      await frame()
      expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth)
      expect(cut(element)).toBe(true)
    })

    it.each([
      { name: 'its text', style: '', options: {} },
      { name: 'its text and a fractional padding', style: 'padding:0 7.3px 0 3.7px', options: {} },
      { name: 'the two runs of a middle cut', style: '', options: { truncate: 'middle' } },
    ])('is not cut in a box as wide as $name', async ({ style, options }) => {
      const elements = ['transform:none', 'transform:scale(0.7)', 'margin-left:0.37px'].map(
        (outer) => {
          const { element } = setup(options, {
            around: `<style>[data-slot]{${style}}</style><div style="${outer}">${boxed('width:fit-content')}</div>`,
          })
          return element
        },
      )
      await frame()
      expect(elements.map(cut)).toEqual([false, false, false])
      for (const element of elements) {
        const outer = element.parentElement!
        outer.style.width = `${parseFloat(getComputedStyle(outer).width) - 0.5}px`
      }
      await frame()
      expect(elements.map(cut)).toEqual([true, true, true])
    })

    it('follows a resize, a new text and a box that appears', async () => {
      const { element } = setup({}, { around: boxed('width:100px;display:none') })
      const parent = element.parentElement!
      await frame()
      expect(cut(element)).toBe(false)
      parent.style.display = 'block'
      await frame()
      expect(cut(element)).toBe(true)
      parent.style.width = '1000px'
      await frame()
      expect(cut(element)).toBe(false)
      element.textContent = LONG.repeat(6)
      await frame()
      expect(cut(element)).toBe(true)
    })

    it('finds a cut made by text spacing on the next hover', async () => {
      const width = naturalWidth(LONG) + 5
      const { instance, element } = setup({}, { around: boxed(`width:${width}px`) })
      await frame()
      element.parentElement!.style.letterSpacing = '0.12em'
      hover(element)
      expect(cut(element)).toBe(true)
      expect(instance.state.open).toBe(true)
    })

    it('keeps the end of a middle cut in sight, in the order of the text', async () => {
      const { element } = setup({ truncate: 'middle' }, { around: boxed('width:200px') })
      await frame()
      expect(cut(element)).toBe(true)
      const outer = element.getBoundingClientRect()
      const [start, end] = runsOf(element).map((run) => run.getBoundingClientRect())
      expect(end.right).toBeLessThanOrEqual(outer.right + 0.5)
      const drawn = document.createRange()
      drawn.selectNodeContents(runsOf(element)[1])
      expect(drawn.getBoundingClientRect().width).toBeGreaterThan(20)
      expect(drawn.getBoundingClientRect().right).toBeLessThanOrEqual(outer.right + 0.5)
      expect(start.right).toBeLessThanOrEqual(end.left + 0.5)
      expect(element.firstElementChild!.textContent).toBe(LONG)
    })

    it('lays a right-to-left text out from the right in a left-to-right page', async () => {
      const { element } = setup(
        { truncate: 'middle' },
        { text: 'שלום עולם זה טקסט ארוך מאוד לבדיקה', around: boxed('width:120px') },
      )
      await frame()
      const [start, end] = runsOf(element).map((run) => run.getBoundingClientRect())
      expect(start.left).toBeGreaterThanOrEqual(end.right - 0.5)
    })

    describe('copy', () => {
      it('gives the whole string of a middle cut, with a space at the split', () => {
        const text = 'quarterly report final.pdf'
        const { element } = setup(
          { truncate: 'middle', endLength: 10 },
          { text, around: boxed('width:100px') },
        )
        getSelection()!.selectAllChildren(element)
        expect(copied()).toEqual({ text, prevented: true })
      })

      it('gives the part of the string that is selected', () => {
        const { element } = setup({ truncate: 'middle' }, { around: boxed('width:100px') })
        const [start, end] = runsOf(element).map((run) => run.firstChild!)
        select(start, 9, end, 4)
        expect(copied().text).toBe(LONG.slice(9, LONG.length - 4))
      })

      it('selects both runs of a middle cut on a triple click', () => {
        const { element } = setup({ truncate: 'middle' }, { around: boxed('width:100px') })
        const start = runsOf(element)[0]
        getSelection()!.selectAllChildren(start)
        start.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
        expect(copied().text).toBe(start.textContent)
        start.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 3 }))
        expect(copied().text).toBe(LONG)
      })

      it('gives the string when a triple click ends at the start of the next block', () => {
        const { element } = setup(
          { truncate: 'middle' },
          { around: `${boxed('width:100px')}<p>next</p>` },
        )
        const next = element.parentElement!.nextElementSibling!
        select(runsOf(element)[0].firstChild!, 0, next, 0)
        expect(copied()).toEqual({ text: LONG, prevented: true })
      })

      it('leaves a selection that reaches other text to the browser', () => {
        const { element } = setup(
          { truncate: 'middle' },
          { around: `${boxed('width:100px')}<p>next</p>` },
        )
        const next = element.parentElement!.nextElementSibling!
        select(runsOf(element)[0].firstChild!, 0, next.firstChild!, 2)
        expect(copied().prevented).toBe(false)
      })
    })

    it('measures a table of 1,000 cells with one observer', async () => {
      const host = document.createElement('div')
      host.style.cssText = 'display:grid;grid-template-columns:repeat(10,80px)'
      document.body.append(host)
      const started = performance.now()
      const made = Array.from({ length: 1000 }, (_, index) =>
        setup({}, { text: `${index} ${LONG}`, popup: false }),
      )
      for (const { host: cell } of made) host.append(cell)
      const mounted = performance.now()
      await frame()
      const measured = performance.now()
      expect(made.every(({ element }) => cut(element))).toBe(true)
      host.style.gridTemplateColumns = 'repeat(10,90px)'
      const resized = performance.now()
      void host.offsetWidth
      await frame()
      const again = performance.now()
      console.info(
        `1,000 cells: mount ${(mounted - started).toFixed(1)}ms, first measure to idle ${(measured - mounted).toFixed(1)}ms, resize to idle ${(again - resized).toFixed(1)}ms`,
      )
    })
  })
})
