// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'
import { createLayout, settle } from './sticky-layout'
import type { LayerBox } from './sticky-layout'

async function loadSticky() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/sticky')
  return { ...k, kernel, ...module }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

const isHidden = (element: Element) => [
  element.hasAttribute('data-hidden'),
  element.hasAttribute('inert'),
]

describe('stickyPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadSticky>>
  let layout: ReturnType<typeof createLayout>
  let page: ReturnType<ReturnType<typeof createLayout>['container']>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSticky()
  })
  beforeEach(() => {
    layout = createLayout()
    page = layout.container()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    layout.restore()
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}, env: 'browser' | 'server' = 'browser') =>
    s.kernel.createInstance(s.stickyPrimitive, { host: s.testHost.host(env), options })
  const serverAttrs = (options: Record<string, unknown>) =>
    create(options, 'server').part('root', {}).evaluate({}).attrs
  const sticky = (options: Record<string, unknown> = {}, box: LayerBox = {}) => {
    const instance = create(options)
    const element = document.createElement('div')
    // Placed before it is bound, as CSS places it: `mount` makes the element itself.
    const createElement = vi.spyOn(document, 'createElement').mockReturnValueOnce(element)
    page.place(element, { side: options.side as 'top' | undefined, ...box })
    const mounted = mount(instance, 'root', { tag: 'div', container: () => page.scroller })
    createElement.mockRestore()
    unmounts.push(mounted.unmount)
    return { instance, element: mounted.element as HTMLElement, unmount: mounted.unmount }
  }
  const target = (box: LayerBox) => {
    const element = page.place(document.createElement('button'), { position: 'static', ...box })
    page.scroller.append(element)
    return element
  }

  it('renders its side on a server, and is hidden and inert there with a `revealTarget`', () => {
    const plain = serverAttrs({ side: 'bottom' })
    expect(plain['data-side']).toBe('bottom')
    for (const name of ['data-stuck', 'data-hidden', 'inert', 'style']) {
      expect(plain[name]).toBe(undefined)
    }
    const fn = vi.fn(() => null)
    for (const revealTarget of [null, fn]) {
      expect(serverAttrs({ revealTarget })).toMatchObject({ 'data-hidden': '', inert: '' })
    }
    expect(fn).not.toHaveBeenCalled()
  })

  it('gives the element its variables and keeps them through a render', async () => {
    sticky({}, { height: 40 })
    const { element, instance } = sticky({}, { height: 40, inset: (offset) => offset })
    await settle()
    expect(element.style.getPropertyValue('--sticky-offset')).toBe('40px')
    expect(element.style.getPropertyValue('--sticky-available-height')).toBe('560px')
    instance.update({ side: 'top', stack: false })
    await settle()
    expect(element.style.getPropertyValue('--sticky-offset')).toBe('40px')
    expect(page.scroller.style.getPropertyValue('--sticky-offset-top')).toBe('40px')
  })

  it('sets `data-stuck` and reports it with the scroll event', async () => {
    const onStuckChange = vi.fn()
    const { element } = sticky({ onStuckChange }, { flow: 100 })
    await settle()
    expect(onStuckChange).not.toHaveBeenCalled()
    page.scrollTo(150)
    expect(element.getAttribute('data-stuck')).toBe('')
    expect(onStuckChange).toHaveBeenCalledTimes(1)
    const [stuck, details] = onStuckChange.mock.lastCall!
    expect(stuck).toBe(true)
    expect(details).toMatchObject({ reason: 'scroll', trigger: element })
    expect(details.event.type).toBe('scroll')
    page.scrollTo(160)
    expect(onStuckChange).toHaveBeenCalledTimes(1)
    page.scrollTo(0)
    expect(element.hasAttribute('data-stuck')).toBe(false)
    expect(onStuckChange.mock.lastCall![0]).toBe(false)
  })

  it('sets `data-overflowing` when it is taller than the space left', async () => {
    const { element } = sticky({}, { height: 700 })
    await settle()
    expect(element.getAttribute('data-overflowing')).toBe('')
  })

  describe('revealTarget', () => {
    const bar = { side: 'bottom', flow: 2900, height: 50 } as const

    it('reveals once the target was scrolled past the top layers, not while it is ahead', async () => {
      sticky({}, { height: 60 })
      const onRevealedChange = vi.fn()
      const { element } = sticky(
        { side: 'bottom', revealTarget: target({ flow: 1000, height: 40 }), onRevealedChange },
        bar,
      )
      await settle()
      const seen = [0, 700, 979, 980, 2000, 700].map((top) => {
        page.scrollTo(top)
        return isHidden(element)[0]
      })
      expect(seen).toEqual([true, true, true, false, false, true])
      expect(isHidden(element)).toEqual([true, true])
      expect(
        onRevealedChange.mock.calls.map(([revealed, { reason }]) => [revealed, reason]),
      ).toEqual([
        [true, 'scroll'],
        [false, 'scroll'],
      ])
    })

    it('counts in the padding while hidden, and in the variables once revealed', async () => {
      sticky({ side: 'bottom', revealTarget: target({ flow: 1000 }) }, bar)
      await settle()
      const read = () =>
        ['--sticky-offset-bottom', '--sticky-scroll-padding-bottom'].map((name) =>
          page.scroller.style.getPropertyValue(name),
        )
      expect(read()).toEqual(['0px', '50px'])
      page.scrollTo(1500)
      await settle()
      expect(read()).toEqual(['50px', '50px'])
    })

    it('stays revealed while it holds focus, and hides once focus left', async () => {
      const { element } = sticky({ side: 'bottom', revealTarget: target({ flow: 1000 }) }, bar)
      const button = document.createElement('button')
      element.append(button)
      await settle()
      page.scrollTo(1500)
      expect(isHidden(element)).toEqual([false, false])
      button.focus()
      page.scrollTo(0)
      expect(isHidden(element)).toEqual([false, false])
      button.blur()
      await tick()
      expect(isHidden(element)).toEqual([true, true])
    })

    it('hides when the target is gone, and warns', async () => {
      const buy = target({ flow: 1000 })
      const onRevealedChange = vi.fn()
      const { element } = sticky({ side: 'bottom', revealTarget: () => buy, onRevealedChange }, bar)
      await settle()
      page.scrollTo(1500)
      expect(isHidden(element)[0]).toBe(false)
      buy.remove()
      page.scrollTo(1501)
      expect(isHidden(element)).toEqual([true, true])
      expect(onRevealedChange.mock.lastCall![1].reason).toBe('target-missing')
      await tick()
      expect(vi.mocked(console.warn).mock.calls.flat().join('')).toContain('revealTarget')
    })

    it('finds a target that mounts after it, and shows without one', async () => {
      let buy: Element | null = null
      const { element, instance } = sticky({ side: 'bottom', revealTarget: () => buy }, bar)
      await settle()
      buy = target({ flow: 1000 })
      page.scrollTo(1500)
      expect(isHidden(element)[0]).toBe(false)
      page.scrollTo(0)
      expect(isHidden(element)[0]).toBe(true)
      instance.update({ side: 'bottom' })
      await settle()
      expect(isHidden(element)).toEqual([false, false])
    })
  })

  it('takes its layer back on unmount', async () => {
    const { unmount } = sticky({}, { height: 40 })
    await settle()
    expect(page.scroller.style.getPropertyValue('scroll-padding-top')).toContain('40px')
    unmount()
    expect(page.scroller.style.getPropertyValue('scroll-padding-top')).toBe('')
    expect(page.scroller.hasAttribute('data-sticky-scroller')).toBe(false)
  })
})
