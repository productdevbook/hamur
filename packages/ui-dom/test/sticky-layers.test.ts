// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addStickyLayer,
  findStickyScroller,
  getStickyOffsets,
  watchStickyOffsets,
} from '../src/sticky-layers'
import type { StickyLayer, StickyLayerInput, StickyLayerListener } from '../src/sticky-layers'
import { Resizes, createLayout, settle } from './primitive/sticky-layout'
import type { LayerBox } from './primitive/sticky-layout'

/** A layer below every earlier one: `top: var(--sticky-offset)`. */
const below = (offset: number) => offset
/** A resize is measured in the next frame. */
const resize = async () => {
  Resizes.fire()
  await new Promise((resolve) => requestAnimationFrame(resolve))
}
const offsetOf = (element: HTMLElement) => element.style.getPropertyValue('--sticky-offset')

type Container = ReturnType<ReturnType<typeof createLayout>['container']>

describe('sticky layers', () => {
  let layout: ReturnType<typeof createLayout>
  let page: Container
  const layers: StickyLayer[] = []

  beforeEach(() => {
    layout = createLayout()
    page = layout.container()
  })
  afterEach(() => {
    for (const layer of layers.splice(0)) layer.dispose()
    document.body.innerHTML = ''
    layout.restore()
  })

  const add = (
    box: LayerBox,
    input: Partial<StickyLayerInput> = {},
    { container = page, listener }: { container?: Container; listener?: StickyLayerListener } = {},
  ) => {
    const element = document.createElement('div')
    container.scroller.append(element)
    container.place(element, box)
    const layer = addStickyLayer(element, { side: box.side ?? 'top', ...input }, listener)
    layers.push(layer)
    return { element, layer }
  }
  const variable = (name: string, { scroller } = page) => scroller.style.getPropertyValue(name)
  const padding = (side = 'top', { scroller } = page) =>
    scroller.style.getPropertyValue(`scroll-padding-${side}`)

  describe('the sums', () => {
    it('stacks the top layers in the order of the document, not of their mounting', async () => {
      const second = add({ inset: below, height: 50 })
      const first = add({ inset: below, height: 40 })
      page.scroller.prepend(first.element)
      await settle()
      expect(offsetOf(first.element)).toBe('0px')
      expect(offsetOf(second.element)).toBe('40px')
      expect(variable('--sticky-offset-top')).toBe('90px')
      expect(variable('--sticky-offset-bottom')).toBe('0px')
    })

    it('stacks the bottom layers from the last one up', async () => {
      const upper = add({ side: 'bottom', inset: below, height: 50, flow: 2900 })
      const lower = add({ side: 'bottom', inset: below, height: 30, flow: 2950 })
      await settle()
      expect(offsetOf(lower.element)).toBe('0px')
      expect(offsetOf(upper.element)).toBe('30px')
      expect(variable('--sticky-offset-bottom')).toBe('80px')
    })

    it('counts an inset that holds another bar once', async () => {
      add({ position: 'fixed', side: 'bottom', height: 64 })
      add({ position: 'fixed', side: 'bottom', inset: () => 64, height: 40 })
      await settle()
      const { style } = document.documentElement
      expect(style.getPropertyValue('--sticky-offset-bottom')).toBe('104px')
    })

    it('counts what a negative inset leaves', async () => {
      add({ inset: () => -25, height: 40 })
      const next = add({ inset: below, height: 40 })
      await settle()
      expect(offsetOf(next.element)).toBe('15px')
      expect(variable('--sticky-scroll-padding-top')).toBe('55px')
    })

    it('gives a `stack={false}` layer an offset and counts it nowhere', async () => {
      add({ height: 40 })
      const column = add({ inset: below, height: 300 }, { stack: false })
      const next = add({ inset: below, height: 20 })
      await settle()
      expect(offsetOf(column.element)).toBe('40px')
      expect(offsetOf(next.element)).toBe('40px')
      expect(variable('--sticky-offset-top')).toBe('60px')
    })

    it('counts a layer its CSS does not pin nowhere, from the resize that made it static', async () => {
      const box: LayerBox = { height: 40 }
      add(box)
      await settle()
      expect(variable('--sticky-offset-top')).toBe('40px')
      box.position = 'static'
      await resize()
      expect(variable('--sticky-offset-top')).toBe('0px')
      expect(padding()).toBe('')
    })

    it('leaves the height without the other layers of both sides', async () => {
      add({ height: 40 })
      add({ side: 'bottom', height: 60, flow: 2900 })
      const { layer, element } = add({ inset: below, height: 501 }, { stack: false })
      await settle()
      expect(element.style.getPropertyValue('--sticky-available-height')).toBe('500px')
      expect(layer.facts).toMatchObject({ availableHeight: 500, overflowing: true })
    })

    it('keeps `overflowing` until the container grows, not for a resize of the layer', async () => {
      const box: LayerBox = { height: 700 }
      const { layer } = add(box)
      await settle()
      expect(layer.facts!.overflowing).toBe(true)
      box.height = 100
      layer.refresh()
      expect(layer.facts!.overflowing).toBe(true)
      await resize()
      expect(layer.facts!.overflowing).toBe(true)
      page.size.height = 100
      await resize()
      expect(layer.facts!.overflowing).toBe(true)
      page.size.height = 650
      await resize()
      expect(layer.facts!.overflowing).toBe(false)
    })

    it('settles when `overflowing` shrinks the layer, and the container with it', async () => {
      const box: LayerBox = { height: 700 }
      const seen: boolean[] = []
      add(
        box,
        {},
        {
          listener: ({ overflowing }) => {
            seen.push(overflowing)
            box.height = overflowing ? 100 : 700
            page.size.height = overflowing ? 100 : 600
          },
        },
      )
      await settle()
      for (let index = 0; index < 4; index += 1) await resize()
      expect(seen).toEqual([true, true, true, true, true])
    })

    it('ends `overflowing` once the container is wider', async () => {
      const box: LayerBox = { height: 700 }
      const { layer } = add(box)
      await settle()
      box.height = 100
      Object.defineProperty(page.scroller, 'offsetWidth', {
        value: page.scroller.offsetWidth + 300,
      })
      await resize()
      expect(layer.facts!.overflowing).toBe(false)
    })
  })

  describe('a scroll', () => {
    it('is stuck only while shifted from its place, at the end of its container too', async () => {
      const listener = vi.fn<StickyLayerListener>()
      const { layer } = add({ flow: 100, height: 40, end: 500 }, {}, { listener })
      await settle()
      expect(listener.mock.lastCall![1].reason).toBe('initial')
      const seen = [0, 100, 101, 300, 480, 600].map((top) => {
        page.scrollTo(top)
        return layer.facts!.stuck
      })
      expect(seen).toEqual([false, false, true, true, true, true])
      expect(listener.mock.lastCall![1].reason).toBe('scroll')
      expect(listener.mock.lastCall![1].event!.type).toBe('scroll')
    })

    it('is not stuck at the top of an unscrolled page, though it covers', async () => {
      const { layer } = add({ flow: 0, height: 40 })
      await settle()
      expect(layer.facts!.stuck).toBe(false)
      expect(variable('--sticky-offset-top')).toBe('40px')
    })

    it('is stuck at the bottom until its place is reached', async () => {
      const { layer } = add({ side: 'bottom', flow: 1000, height: 40 })
      await settle()
      expect(layer.facts!.stuck).toBe(true)
      page.scrollTo(440)
      expect(layer.facts!.stuck).toBe(false)
    })

    it('is stuck with a negative inset once its place passed it', async () => {
      const { layer } = add({ flow: 0, inset: () => -25, height: 40 })
      await settle()
      page.scrollTo(25)
      expect(layer.facts!.stuck).toBe(false)
      page.scrollTo(27)
      expect(layer.facts!.stuck).toBe(true)
    })

    it('is never stuck when fixed', async () => {
      const { layer } = add({ position: 'fixed', height: 40 })
      await settle()
      expect(layer.scroller).toBe(document.documentElement)
      expect(layer.facts!.stuck).toBe(false)
    })

    it('counts a layer in the variables only while it is there, in the padding always', async () => {
      add({ flow: 100, height: 40, end: 500 })
      await settle()
      const seen = [0, 100, 300, 480, 600].map((top) => {
        page.scrollTo(top)
        return [variable('--sticky-offset-top'), variable('--sticky-scroll-padding-top')]
      })
      expect(seen).toEqual([
        ['0px', '40px'],
        ['40px', '40px'],
        ['40px', '40px'],
        ['20px', '40px'],
        ['0px', '40px'],
      ])
    })

    it('measures the place again when the content grew', async () => {
      const box: LayerBox = { flow: 100, height: 40 }
      const { layer } = add(box)
      await settle()
      box.flow = 400
      page.size.content = 3300
      page.scrollTo(200)
      expect(layer.facts!.stuck).toBe(false)
      expect(layer.getPinStart()).toBe(400)
    })

    it('leaves the inline position of the element as it was', async () => {
      const { element } = add({ flow: 100, height: 40 })
      element.style.setProperty('top', '3px', 'important')
      await settle()
      expect(element.style.getPropertyValue('top')).toBe('3px')
      expect(element.style.getPropertyPriority('top')).toBe('important')
      expect(element.style.position).toBe('')
      expect(element.style.bottom).toBe('')
    })
  })

  describe('a container that is scaled while it opens', () => {
    it.each([{ scale: 0.9 }, { scale: 0.25 }])(
      'is measured in layout px at $scale',
      async ({ scale }) => {
        page.size.scale = scale
        const first = add({ flow: 200, height: 44 })
        const second = add({ flow: 244, inset: below, height: 30 })
        await settle()
        expect(offsetOf(second.element)).toBe('44px')
        expect(variable('--sticky-scroll-padding-top')).toBe('74px')
        expect(first.layer.getPinStart()).toBeCloseTo(200)
        page.size.scale = 1
        page.scrollTo(150)
        expect(first.layer.facts!.stuck).toBe(false)
        page.scrollTo(210)
        expect(first.layer.facts!.stuck).toBe(true)
        expect(second.layer.facts!.stuck).toBe(true)
      },
    )

    it.each([{ type: 'transitionend' }, { type: 'animationend' }])(
      'is measured again on $type when it opened from nothing',
      async ({ type }) => {
        page.size.scale = 0
        const { layer } = add({ flow: 200, height: 44 })
        await settle()
        expect(variable('--sticky-scroll-padding-top')).toBe('44px')
        page.size.scale = 1
        page.scroller.dispatchEvent(new Event(type, { bubbles: true }))
        expect(layer.getPinStart()).toBe(200)
        expect(variable('--sticky-offset-top')).toBe('0px')
        expect(layer.facts!.stuck).toBe(false)
      },
    )
  })

  describe('getPinStart', () => {
    it('is where a layer meets its edge, whatever the scroll', async () => {
      const top = add({ flow: 200, inset: () => 30, height: 40 })
      const bottom = add({ side: 'bottom', flow: 1000, inset: () => 10, height: 40 })
      const fixed = add({ position: 'fixed', height: 40 })
      await settle()
      for (const at of [0, 170, 900]) {
        page.scrollTo(at)
        expect(top.layer.getPinStart()).toBe(170)
        expect(bottom.layer.getPinStart()).toBe(450)
        expect(fixed.layer.getPinStart()).toBe(null)
      }
    })
  })

  describe('the composer’s inputs', () => {
    it('leaves a reduced cover out of the variables and in the padding', async () => {
      const header = add({ inset: below, height: 60 })
      const next = add({ inset: below, height: 40 })
      await settle()
      header.layer.update({ reduced: 60 })
      await settle()
      expect(offsetOf(next.element)).toBe('0px')
      expect(variable('--sticky-offset-top')).toBe('40px')
      expect(variable('--sticky-scroll-padding-top')).toBe('100px')
      header.layer.update({ reduced: 20 })
      await settle()
      expect(offsetOf(next.element)).toBe('40px')
      expect(variable('--sticky-scroll-padding-top')).toBe('100px')
    })

    it('counts a layer that covers nothing in neither', async () => {
      const bar = add(
        { side: 'bottom', position: 'sticky', height: 60, flow: 2900 },
        { covers: false },
      )
      await settle()
      expect(variable('--sticky-offset-bottom')).toBe('0px')
      expect(variable('--sticky-scroll-padding-bottom')).toBe('0px')
      expect(padding('bottom')).toBe('')
      bar.layer.update({ covers: true })
      await settle()
      expect(variable('--sticky-offset-bottom')).toBe('60px')
      expect(variable('--sticky-scroll-padding-bottom')).toBe('60px')
    })
  })

  describe('subscribers', () => {
    it('are told when a total changes, for layers added after them, until they stop', async () => {
      const fn = vi.fn()
      const stop = watchStickyOffsets(page.scroller, fn)
      const header = add({ height: 60 })
      await settle()
      expect(fn.mock.calls).toEqual([[{ top: 60, bottom: 0, paddingTop: 60, paddingBottom: 0 }]])
      page.scrollTo(100)
      expect(fn).toHaveBeenCalledTimes(1)
      header.layer.update({ reduced: 60 })
      await settle()
      expect(fn.mock.lastCall).toEqual([{ top: 0, bottom: 0, paddingTop: 60, paddingBottom: 0 }])
      expect(getStickyOffsets(page.scroller).paddingTop).toBe(60)
      header.layer.dispose()
      expect(fn.mock.lastCall).toEqual([{ top: 0, bottom: 0, paddingTop: 0, paddingBottom: 0 }])
      stop()
      add({ height: 20 })
      await settle()
      expect(fn).toHaveBeenCalledTimes(3)
    })
  })

  describe('the scroll padding', () => {
    it('keeps at least the author’s, and gives it back with the last layer', async () => {
      page.scroller.style.setProperty('scroll-padding-top', '80px')
      const first = add({ inset: below, height: 40 })
      const second = add({ inset: below, height: 50 })
      await settle()
      expect(padding()).toBe('var(--sticky-focus-scroll-padding, max(80px, 90px))')
      first.layer.dispose()
      await settle()
      expect(padding()).toBe('var(--sticky-focus-scroll-padding, max(80px, 50px))')
      second.layer.dispose()
      expect(padding()).toBe('80px')
      for (const name of ['--sticky-offset-top', '--sticky-scroll-padding-top']) {
        expect(variable(name)).toBe('')
      }
      expect(page.scroller.hasAttribute('data-sticky-scroller')).toBe(false)
      expect(offsetOf(second.element)).toBe('')
    })

    it('does not take back a value the app wrote since', async () => {
      const { layer } = add({ height: 40 })
      await settle()
      page.scroller.style.setProperty('scroll-padding-top', '12px')
      layer.dispose()
      expect(padding()).toBe('12px')
    })

    it('is the app’s when any layer has `scrollPadding={false}`, with the variables kept', async () => {
      add({ height: 40 })
      await settle()
      expect(padding()).toContain('40px')
      add({ inset: below, height: 20 }, { scrollPadding: false })
      await settle()
      expect(padding()).toBe('')
      expect(variable('--sticky-scroll-padding-top')).toBe('60px')
    })
  })

  describe('scroll containers', () => {
    it('stay apart, each marked with its depth', async () => {
      const inner = layout.container()
      page.scroller.append(inner.scroller)
      const outside = add({ height: 40 })
      const inside = add({ height: 30 }, {}, { container: inner })
      await settle()
      expect(variable('--sticky-offset-top')).toBe('40px')
      expect(variable('--sticky-offset-top', inner)).toBe('30px')
      expect(page.scroller.getAttribute('data-sticky-scroller')).toBe('1')
      expect(outside.element.getAttribute('data-sticky-layer')).toBe('1')
      expect(inner.scroller.getAttribute('data-sticky-scroller')).toBe('2')
      expect(inside.element.getAttribute('data-sticky-layer')).toBe('2')
    })

    it('hand a layer over when its CSS makes it fixed', async () => {
      const box: LayerBox = { height: 40 }
      const { layer } = add(box)
      await settle()
      box.position = 'fixed'
      await resize()
      await settle()
      expect(layer.scroller).toBe(document.documentElement)
      expect(variable('--sticky-offset-top')).toBe('')
      expect(getStickyOffsets(document.documentElement).top).toBe(40)
    })

    it('are found through a shadow root, the body’s overflow being the page’s', () => {
      const host = document.createElement('div')
      page.scroller.append(host)
      const inner = document.createElement('div')
      host.attachShadow({ mode: 'open' }).append(inner)
      expect(findStickyScroller(inner)).toBe(page.scroller)
      document.body.style.overflow = 'auto'
      const alone = document.createElement('div')
      document.body.append(alone)
      expect(findStickyScroller(alone)).toBe(document.documentElement)
      document.body.style.overflow = ''
    })
  })

  it('ends its search in a document that was replaced', () => {
    const root = document.createElement('html')
    const element = document.createElement('div')
    root.append(element)
    expect(findStickyScroller(element)).toBe(document.documentElement)
  })

  describe('a resize', () => {
    it('is measured in the next frame, not in the observer', async () => {
      const box: LayerBox = { height: 40 }
      add(box)
      await settle()
      box.height = 90
      Resizes.fire()
      expect(variable('--sticky-offset-top')).toBe('40px')
      await resize()
      expect(variable('--sticky-offset-top')).toBe('90px')
    })

    it('is seen on the children of the container, those added later too', async () => {
      const observe = vi.spyOn(Resizes.prototype, 'observe')
      const { element } = add({ height: 40 })
      await settle()
      const list = document.createElement('div')
      page.scroller.append(list)
      expect(observe).not.toHaveBeenCalledWith(list)
      await settle()
      await resize()
      expect(observe).toHaveBeenCalledWith(list)
      expect(observe).toHaveBeenCalledWith(element)
      observe.mockRestore()
    })

    it('takes the inset a running transition ends at, and leaves the transition alone', async () => {
      const { element } = add({ flow: 100, height: 40 })
      const effect = { getKeyframes: () => [{ top: '0px' }, { top: '30px' }] }
      element.getAnimations = () => [{ transitionProperty: 'top', effect }] as never
      const set = vi.spyOn(element.style, 'setProperty')
      await settle()
      expect(variable('--sticky-scroll-padding-top')).toBe('70px')
      expect(set.mock.calls.map(([name]) => name)).not.toContain('top')
    })
  })

  describe('focus in a layer', () => {
    it('leaves the mark off a layer that needs a scroll to be in view', async () => {
      const { element } = add({ flow: 100, height: 40, end: 500 })
      await settle()
      const marked = [0, 300, 480, 600].map((top) => {
        page.scrollTo(top)
        return element.hasAttribute('data-sticky-layer')
      })
      expect(marked).toEqual([true, true, false, false])
    })

    it('drops the padding by script for a layer in another tree, and undoes a scroll', async () => {
      const host = document.createElement('div')
      page.scroller.append(host)
      const element = page.place(document.createElement('div'), { height: 40 })
      const button = document.createElement('button')
      const after = document.createElement('button')
      element.append(button)
      host.attachShadow({ mode: 'open' }).append(element, after)
      layers.push(addStickyLayer(element, { side: 'top' }))
      await settle()
      page.scrollTo(200)
      const focus = '--sticky-focus-scroll-padding'
      expect(variable(focus)).toBe('')
      page.size.top = 160
      button.focus()
      expect(variable(focus)).toBe('0px')
      expect(page.size.top).toBe(200)
      after.focus()
      expect(variable(focus)).toBe('')
      page.size.top = 300
      button.focus()
      expect(variable(focus)).toBe('0px')
      expect(page.size.top).toBe(300)
    })

    it('gives the padding back from a click to the next input, but not to a text field', async () => {
      const host = document.createElement('div')
      page.scroller.append(host)
      const element = page.place(document.createElement('div'), { height: 40 })
      const button = document.createElement('button')
      const field = document.createElement('input')
      element.append(button, field)
      host.attachShadow({ mode: 'open' }).append(element)
      layers.push(addStickyLayer(element, { side: 'top' }))
      await settle()
      const read = () => [
        variable('--sticky-focus-scroll-padding'),
        page.scroller.getAttribute('data-sticky-scroller'),
      ]
      button.focus()
      expect(read()).toEqual(['0px', '1'])
      button.click()
      expect(read()).toEqual(['', ''])
      button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true }))
      expect(read()).toEqual(['0px', '1'])
      button.click()
      field.focus()
      expect(read()).toEqual(['0px', '1'])
      field.click()
      expect(read()).toEqual(['0px', '1'])
    })
  })
})
