// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'
import { Resizes, createLayout, settle as microtask } from './sticky-layout'
import type { LayerBox } from './sticky-layout'

async function loadHeader() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/header')
  const layers = await import('../../src/popups/layers')
  const log = await import('@hamur/ui-utils/warn')
  return { ...k, kernel, ...module, ...layers, resetLog: log.reset }
}

/** The static height moves the inset, so the first reading is a measure later. */
const settle = async () => {
  for (let count = 0; count < 4; count += 1) await microtask()
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const shiftOf = (row: HTMLElement) => row.style.getPropertyValue('--header-row-shift')
const isHidden = (row: HTMLElement) => row.hasAttribute('data-hidden')
const layer = (element: Element, trigger: Element) => ({
  element: () => element,
  trigger: () => trigger,
  escapeKey: () => false,
  escape: () => false,
})
const touch = (target: HTMLElement, type: string) =>
  target.dispatchEvent(
    Object.assign(new MouseEvent(type, { bubbles: true }), { pointerType: 'touch' }),
  )
const logged = (method: 'warn' | 'error') => vi.mocked(console[method]).mock.calls.flat().join('')

interface RowSpec {
  scrollPolicy?: 'sticky' | 'static' | 'hide' | 'compact'
  height?: number
  compactHeight?: number
  onHiddenChange?: unknown
  onCompactChange?: unknown
}

describe('headerPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadHeader>>
  let layout: ReturnType<typeof createLayout>
  let page: ReturnType<ReturnType<typeof createLayout>['container']>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await loadHeader()
  })
  beforeEach(() => {
    layout = createLayout()
    page = layout.container()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    layout.restore()
    s.resetLog()
    vi.restoreAllMocks()
  })

  const create = (
    primitive: 'headerPrimitive' | 'headerRowPrimitive',
    options: Record<string, unknown> = {},
    env: 'browser' | 'server' = 'browser',
  ) => s.kernel.createInstance(s[primitive], { host: s.testHost.host(env), options })

  const mountAs = (
    element: HTMLElement,
    instance: ReturnType<typeof create>,
    container: () => Element,
  ) => {
    const createElement = vi.spyOn(document, 'createElement').mockReturnValueOnce(element)
    const mounted = mount(instance, 'root', { container })
    createElement.mockRestore()
    cleanups.push(mounted.unmount)
    return mounted
  }

  const addRow = (header: HTMLElement, spec: RowSpec) => {
    const { height = 40, compactHeight = height, ...options } = spec
    const element = document.createElement('div')
    const size = { height, compactHeight }
    element.getBoundingClientRect = () =>
      ({
        height: element.hasAttribute('data-compact') ? size.compactHeight : size.height,
      }) as DOMRect
    const button = document.createElement('button')
    element.append(button)
    const instance = create('headerRowPrimitive', options)
    const mounted = mountAs(element, instance, () => header)
    return { element, button, instance, size, unmount: mounted.unmount }
  }

  /** A header above its container's content, whose CSS lets the static Rows leave. */
  const header = async (
    specs: RowSpec[],
    {
      options = {},
      box = {},
      around = 0,
    }: { options?: Record<string, unknown>; box?: LayerBox; around?: number } = {},
  ) => {
    const element = document.createElement('header')
    const heightOf = () => {
      const rows = Array.from(element.children, (row) => row.getBoundingClientRect().height)
      const least = parseFloat(element.style.getPropertyValue('--header-expanded-height')) || 0
      return Math.max(
        least,
        rows.reduce((sum, each) => sum + each, around),
      )
    }
    page.place(element, {
      inset: (offset) =>
        offset - (parseFloat(element.style.getPropertyValue('--header-static-height')) || 0),
      get height() {
        return heightOf()
      },
      ...box,
    } as LayerBox)
    const instance = create('headerPrimitive', options)
    const mounted = mountAs(element, instance, () => page.scroller)
    const rows = specs.map((spec) => addRow(element, spec))
    await settle()
    return { element, instance, rows, unmount: mounted.unmount }
  }

  const read = (name: string) => page.scroller.style.getPropertyValue(name)
  const scrollTo = async (top: number) => {
    page.scrollTo(top)
    await settle()
  }

  it('renders the policy on a server, and no state', () => {
    const root = create('headerPrimitive', {}, 'server').part('root', {}).evaluate({}).attrs
    expect(
      Object.values(root).filter((value) => value !== undefined && value !== 'header'),
    ).toEqual([])
    const row = create('headerRowPrimitive', { scrollPolicy: 'hide' }, 'server')
    const { attrs } = row.part('root', {}).evaluate({})
    expect(attrs['data-scroll-policy']).toBe('hide')
    for (const name of ['data-hidden', 'data-shifted', 'data-compact', 'style']) {
      expect(attrs[name]).toBe(undefined)
    }
  })

  it('is a Sticky layer, and reports when it is stuck', async () => {
    const onStuckChange = vi.fn()
    const { element } = await header([{ height: 60 }], {
      options: { onStuckChange },
      box: { flow: 100 },
    })
    expect(page.scroller.style.getPropertyValue('scroll-padding-top')).toContain('60px')
    await scrollTo(150)
    expect(element.getAttribute('data-stuck')).toBe('')
    expect(page.scroller.style.getPropertyValue('--sticky-offset-top')).toBe('60px')
    expect(onStuckChange).toHaveBeenCalledTimes(1)
    expect(onStuckChange.mock.lastCall![0]).toBe(true)
    expect(onStuckChange.mock.lastCall![1]).toMatchObject({ reason: 'scroll', trigger: element })
  })

  it('leaves the scroll padding to the app with `scrollPadding={false}`', async () => {
    const { instance } = await header([{}], { options: { scrollPadding: false } })
    expect(page.scroller.style.getPropertyValue('scroll-padding-top')).toBe('')
    instance.update({ scrollPadding: true })
    await settle()
    expect(page.scroller.style.getPropertyValue('scroll-padding-top')).toContain('40px')
  })

  describe('static Rows', () => {
    it('gives the Root their height, and covers only the others', async () => {
      const { element } = await header([
        { scrollPolicy: 'static', height: 30 },
        { scrollPolicy: 'sticky', height: 60 },
        { scrollPolicy: 'static', height: 20 },
      ])
      expect(element.style.getPropertyValue('--header-static-height')).toBe('30px')
      await scrollTo(20)
      expect(element.hasAttribute('data-stuck')).toBe(false)
      await scrollTo(500)
      expect(element.hasAttribute('data-stuck')).toBe(true)
      expect(page.scroller.style.getPropertyValue('--sticky-offset-top')).toBe('80px')
    })

    it('stays while focus or an open popup is in one, and leaves again after', async () => {
      const { element, rows } = await header([
        { scrollPolicy: 'static', height: 30 },
        { height: 60 },
      ])
      const height = () => element.style.getPropertyValue('--header-static-height')
      const [first, second] = rows
      await scrollTo(500)
      second.button.focus()
      await settle()
      expect(height()).toBe('30px')

      first.button.focus()
      await settle()
      expect(height()).toBe('0px')
      expect(read('--sticky-offset-top')).toBe('90px')
      await scrollTo(700)
      expect(height()).toBe('0px')

      first.button.setAttribute('data-popup-open', '')
      first.button.blur()
      await tick()
      await settle()
      expect(height()).toBe('0px')

      first.button.removeAttribute('data-popup-open')
      await scrollTo(710)
      await settle()
      expect(height()).toBe('30px')
      expect(read('--sticky-offset-top')).toBe('60px')
    })

    it('leaves once focus moves to another Row, but not during a press', async () => {
      const { element, rows } = await header([
        { scrollPolicy: 'static', height: 30 },
        { height: 60 },
      ])
      const height = () => element.style.getPropertyValue('--header-static-height')
      await scrollTo(500)
      rows[0].button.focus()
      await settle()
      const { button } = rows[1]
      button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
      button.focus()
      await tick()
      await settle()
      expect(height()).toBe('0px')
      button.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
      await tick()
      await settle()
      expect(height()).toBe('30px')
    })

    it('has none under a fixed Root', async () => {
      const { element } = await header([{ scrollPolicy: 'static' }, {}], {
        box: { position: 'fixed' },
      })
      expect(element.style.getPropertyValue('--header-static-height')).toBe('0px')
    })
  })

  describe('hide Rows', () => {
    const specs: RowSpec[] = [
      { scrollPolicy: 'static', height: 30 },
      { scrollPolicy: 'hide', height: 40 },
      { scrollPolicy: 'sticky', height: 60 },
    ]

    it('hides past the header, measured from where it pins, and comes back 10px up', async () => {
      const onHiddenChange = vi.fn()
      const { rows } = await header([specs[0], { ...specs[1], onHiddenChange }, specs[2]])
      const [first, hide, sticky] = rows.map((row) => row.element)
      await scrollTo(130)
      expect(isHidden(hide)).toBe(false)
      await scrollTo(131)
      expect(isHidden(hide)).toBe(true)
      expect([first, hide, sticky].map(shiftOf)).toEqual(['', '40px', '40px'])
      expect([hide, sticky].map((row) => row.hasAttribute('data-shifted'))).toEqual([true, true])
      expect(isHidden(sticky)).toBe(false)
      const [hidden, details] = onHiddenChange.mock.lastCall!
      expect([hidden, details.reason, details.event.type]).toEqual([true, 'scroll', 'scroll'])
      await scrollTo(121)
      expect(isHidden(hide)).toBe(true)
      await scrollTo(120)
      expect(isHidden(hide)).toBe(false)
      expect(shiftOf(sticky)).toBe('')
      expect(onHiddenChange).toHaveBeenCalledTimes(2)
    })

    it('keeps the hidden height in the padding, not in the covered height', async () => {
      await header(specs)
      await scrollTo(500)
      expect(read('--sticky-offset-top')).toBe('60px')
      expect(read('--sticky-scroll-padding-top')).toBe('100px')
    })

    it('stays hidden at the end of the page', async () => {
      const { rows } = await header(specs)
      await scrollTo(2400)
      expect(isHidden(rows[1].element)).toBe(true)
    })

    it('shows at once when focus enters any Row, and while it stays', async () => {
      const onHiddenChange = vi.fn()
      const { rows } = await header([specs[0], { ...specs[1], onHiddenChange }, specs[2]])
      const { element } = rows[1]
      await scrollTo(500)
      expect(isHidden(element)).toBe(true)
      rows[2].button.focus()
      expect(isHidden(element)).toBe(false)
      expect(onHiddenChange.mock.lastCall![1].reason).toBe('focus-in')
      await scrollTo(900)
      expect(isHidden(element)).toBe(false)
      rows[2].button.blur()
      await scrollTo(1000)
      expect(isHidden(element)).toBe(false)
      await scrollTo(1001)
      expect(isHidden(element)).toBe(true)
    })

    it('waits for the end of a press before it moves the Rows', async () => {
      const { rows } = await header(specs)
      await scrollTo(500)
      const { button } = rows[2]
      button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
      button.focus()
      expect(isHidden(rows[1].element)).toBe(true)
      button.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
      expect(isHidden(rows[1].element)).toBe(true)
      await tick()
      expect(isHidden(rows[1].element)).toBe(false)
    })

    describe('a tap, whose focus and click come after its pointerup', () => {
      const tap = async () => {
        const { element, rows } = await header(specs)
        await scrollTo(500)
        const { button } = rows[2]
        touch(button, 'pointerdown')
        touch(button, 'pointerup')
        await tick()
        button.focus()
        return { element, button, hide: rows[1].element }
      }

      it('waits for the click before it moves the Rows', async () => {
        const { button, hide } = await tap()
        await tick()
        expect(isHidden(hide)).toBe(true)
        button.click()
        expect(isHidden(hide)).toBe(true)
        await tick()
        expect(isHidden(hide)).toBe(false)
      })

      it('waits for the click before a static Row leaves', async () => {
        const { element, rows } = await header(specs)
        const height = () => element.style.getPropertyValue('--header-static-height')
        await scrollTo(500)
        rows[0].button.focus()
        await settle()
        const { button } = rows[2]
        touch(button, 'pointerdown')
        touch(button, 'pointerup')
        await tick()
        button.focus()
        await tick()
        await settle()
        expect(height()).toBe('0px')
        button.click()
        await tick()
        await settle()
        expect(height()).toBe('30px')
      })

      it('moves them without a click too, after a while', async () => {
        const { hide } = await tap()
        await wait(300)
        expect(isHidden(hide)).toBe(true)
        await wait(300)
        expect(isHidden(hide)).toBe(false)
      })

      it('moves them once a scroll takes the touch over', async () => {
        const { rows } = await header(specs)
        await scrollTo(500)
        const { button } = rows[2]
        touch(button, 'pointerdown')
        button.focus()
        touch(button, 'pointercancel')
        await tick()
        expect(isHidden(rows[1].element)).toBe(false)
      })

      it('holds them through a second press that starts before the click', async () => {
        const { button, hide } = await tap()
        await wait(300)
        touch(button, 'pointerdown')
        await wait(300)
        expect(isHidden(hide)).toBe(true)
        touch(button, 'pointerup')
        button.click()
        await tick()
        expect(isHidden(hide)).toBe(false)
      })
    })

    it('stays while a popup of the header is open, a nested one in a portal too', async () => {
      const { rows } = await header(specs)
      const popup = document.createElement('div')
      const inner = document.createElement('button')
      popup.append(inner)
      document.body.append(popup)
      const menu = layer(popup, rows[2].button)
      const submenu = layer(document.createElement('div'), inner)
      s.pushLayer(document, menu)
      s.pushLayer(document, submenu)
      cleanups.push(() => {
        s.popLayer(document, submenu)
        s.popLayer(document, menu)
      })
      await scrollTo(500)
      expect(isHidden(rows[1].element)).toBe(false)
      s.popLayer(document, submenu)
      s.popLayer(document, menu)
      await scrollTo(601)
      expect(isHidden(rows[1].element)).toBe(true)
      s.pushLayer(document, layer(popup, document.body))
      await scrollTo(700)
      expect(isHidden(rows[1].element)).toBe(true)
    })

    it.each([
      { name: 'data-popup-open', attributes: { 'data-popup-open': '' }, held: true },
      {
        name: 'an expanded popup trigger',
        attributes: { 'aria-haspopup': 'dialog', 'aria-expanded': 'true' },
        held: true,
      },
      { name: 'aria-expanded alone', attributes: { 'aria-expanded': 'true' }, held: false },
    ])('with $name in the header, stays: $held', async ({ attributes, held }) => {
      const { rows } = await header(specs)
      for (const [name, value] of Object.entries(attributes)) {
        rows[2].button.setAttribute(name, value)
      }
      await scrollTo(500)
      expect(isHidden(rows[1].element)).toBe(!held)
    })

    it('shows for a jump, through the scroll that follows it', async () => {
      const { rows } = await header(specs)
      await scrollTo(500)
      expect(isHidden(rows[1].element)).toBe(true)
      window.dispatchEvent(new Event('hashchange'))
      expect(isHidden(rows[1].element)).toBe(false)
      await scrollTo(1500)
      expect(isHidden(rows[1].element)).toBe(false)
      await wait(200)
      await scrollTo(2000)
      expect(isHidden(rows[1].element)).toBe(true)
    })

    it('shows when another link becomes the current page', async () => {
      const { rows } = await header(specs)
      await scrollTo(500)
      rows[2].button.setAttribute('aria-current', 'true')
      await tick()
      expect(isHidden(rows[1].element)).toBe(true)
      rows[2].button.setAttribute('aria-current', 'page')
      await tick()
      expect(isHidden(rows[1].element)).toBe(false)
    })

    it('does nothing under a Root that its CSS does not pin', async () => {
      const { element, rows } = await header(specs, { box: { position: 'static' } })
      await scrollTo(500)
      expect(isHidden(rows[1].element)).toBe(false)
      expect(element.hasAttribute('data-stuck')).toBe(false)
    })

    it('comes back when its policy changes', async () => {
      const { rows } = await header(specs)
      await scrollTo(500)
      expect(isHidden(rows[1].element)).toBe(true)
      rows[1].instance.update({ scrollPolicy: 'sticky' })
      await settle()
      expect(isHidden(rows[1].element)).toBe(false)
      expect(shiftOf(rows[2].element)).toBe('')
    })

    it('follows the order of Rows that swap places', async () => {
      const { element, rows } = await header([
        { scrollPolicy: 'hide', height: 40 },
        { scrollPolicy: 'sticky', height: 60 },
      ])
      await scrollTo(500)
      expect(shiftOf(rows[1].element)).toBe('40px')
      element.append(rows[0].element)
      await settle()
      expect(rows[1].element.hasAttribute('data-shifted')).toBe(false)
      expect(isHidden(rows[0].element)).toBe(true)
      expect(shiftOf(rows[0].element)).toBe('40px')
    })

    it('measures a Row added and one taken away later', async () => {
      const { element, rows } = await header([{ height: 60 }])
      const late = addRow(element, { scrollPolicy: 'hide', height: 40 })
      await settle()
      await scrollTo(500)
      expect(shiftOf(late.element)).toBe('40px')
      expect(page.scroller.style.getPropertyValue('--sticky-offset-top')).toBe('60px')
      late.unmount()
      await settle()
      expect(rows[0].element.hasAttribute('data-shifted')).toBe(false)
      expect(page.scroller.style.getPropertyValue('--sticky-scroll-padding-top')).toBe('60px')
    })
  })

  describe('compact Rows', () => {
    it('compacts past its height and expands only where the Root pins', async () => {
      const onCompactChange = vi.fn()
      const { rows } = await header([
        { scrollPolicy: 'compact', height: 80, compactHeight: 50, onCompactChange },
      ])
      const { element } = rows[0]
      const isCompact = () => element.hasAttribute('data-compact')
      await scrollTo(80)
      expect(isCompact()).toBe(false)
      await scrollTo(81)
      expect(isCompact()).toBe(true)
      expect(onCompactChange.mock.lastCall![0]).toBe(true)
      expect(onCompactChange.mock.lastCall![1].reason).toBe('scroll')
      await scrollTo(40)
      expect(isCompact()).toBe(true)
      await scrollTo(0)
      expect(isCompact()).toBe(false)
      expect(onCompactChange).toHaveBeenCalledTimes(2)
    })

    it('gives the Root its expanded height before the Row gets smaller', async () => {
      const seen: string[] = []
      const { element, rows } = await header([
        {
          scrollPolicy: 'compact',
          height: 80,
          compactHeight: 50,
          onCompactChange: () =>
            seen.push(element.style.getPropertyValue('--header-expanded-height')),
        },
        { height: 40 },
      ])
      await scrollTo(200)
      expect(seen).toEqual(['120px'])
      Resizes.fire()
      await settle()
      expect(rows[0].element.getBoundingClientRect().height).toBe(50)
      expect(element.style.getPropertyValue('--header-expanded-height')).toBe('120px')
      expect(page.scroller.style.getPropertyValue('--sticky-offset-top')).toBe('90px')
      expect(page.scroller.style.getPropertyValue('--sticky-scroll-padding-top')).toBe('120px')
      await scrollTo(0)
      Resizes.fire()
      await settle()
      expect(element.style.getPropertyValue('--header-expanded-height')).toBe('')
      expect(page.scroller.style.getPropertyValue('--sticky-offset-top')).toBe('120px')
    })

    it.each([
      { name: 'scrolled after it mounts', before: 0 },
      { name: 'mounted on a scrolled page', before: 200 },
    ])('counts what no Row fills in the expanded height, $name', async ({ before }) => {
      page.size.top = before
      const { element, rows } = await header(
        [{ scrollPolicy: 'compact', height: 80, compactHeight: 50 }],
        { around: 10 },
      )
      await scrollTo(200)
      expect(rows[0].element.hasAttribute('data-compact')).toBe(true)
      expect(element.style.getPropertyValue('--header-expanded-height')).toBe('90px')
    })

    it('lets go of a compact Row whose element has left before its cleanup', async () => {
      const { element, rows } = await header([
        { height: 60 },
        { scrollPolicy: 'compact', height: 80, compactHeight: 50 },
      ])
      await scrollTo(200)
      expect(element.style.getPropertyValue('--header-expanded-height')).toBe('140px')
      rows[1].element.remove()
      rows[1].unmount()
      await settle()
      expect(element.style.getPropertyValue('--header-expanded-height')).toBe('')
    })

    it('holds the expanded height while the Row grows back', async () => {
      const { element, rows } = await header([
        { scrollPolicy: 'compact', height: 80, compactHeight: 50 },
      ])
      await scrollTo(200)
      let running = true
      element.getAnimations = rows[0].element.getAnimations = (() =>
        running ? [{ transitionProperty: 'height' }] : []) as never
      rows[0].size.height = 65
      await scrollTo(0)
      Resizes.fire()
      expect(element.style.getPropertyValue('--header-expanded-height')).toBe('80px')
      running = false
      element.dispatchEvent(new Event('transitionend'))
      expect(element.style.getPropertyValue('--header-expanded-height')).toBe('')
    })
  })

  describe('warnings', () => {
    it('warns about a static Row after one that stays', async () => {
      await header([{}, { scrollPolicy: 'static' }])
      await tick()
      expect(logged('warn')).toContain('follows a Row that stays')
    })

    it('warns inside `main`, and about a second banner', async () => {
      const main = document.createElement('main')
      document.body.append(main)
      main.append(page.scroller)
      await header([{}])
      await tick()
      expect(logged('warn')).toContain('is not the banner of the page')
      expect(logged('warn')).not.toContain('second banner')
      document.body.append(page.scroller, document.createElement('header'))
      await header([{}])
      await tick()
      expect(logged('warn')).toContain('second banner')
    })

    it('reports a Row outside a Root', async () => {
      const main = document.createElement('main')
      document.body.append(main)
      addRow(main, {})
      await tick()
      expect(logged('error')).toContain('outside a Root')
    })

    it('says nothing for a header that works', async () => {
      await header([{ scrollPolicy: 'static' }, {}, { scrollPolicy: 'hide' }])
      await tick()
      expect(logged('warn') + logged('error')).toBe('')
    })
  })

  it('takes its layer and its variables back on unmount', async () => {
    const { element, unmount } = await header([{ scrollPolicy: 'static' }, {}])
    expect(element.style.getPropertyValue('--header-static-height')).toBe('40px')
    unmount()
    expect(element.style.getPropertyValue('--header-static-height')).toBe('')
    expect(page.scroller.style.getPropertyValue('scroll-padding-top')).toBe('')
    expect(page.scroller.hasAttribute('data-sticky-scroller')).toBe(false)
  })
})
