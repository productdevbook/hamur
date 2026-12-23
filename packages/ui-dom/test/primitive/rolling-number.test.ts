// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { renderRollingNumber } from '../rolling-number-fixture'
import type { RenderedRollingNumber } from '../rolling-number-fixture'

describe('rollingNumberPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/rolling-number')
  let bindPart: typeof import('../../src/primitive').bindPart
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/rolling-number')
    bindPart = (await import('../../src/primitive')).bindPart
  })

  const unmounts: (() => void)[] = []
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    Reflect.deleteProperty(Element.prototype, 'getAnimations')
    Reflect.deleteProperty(document, 'getAnimations')
    Reflect.deleteProperty(Element.prototype, 'checkVisibility')
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const render = (
    options: Record<string, unknown> = {},
    given: Parameters<typeof renderRollingNumber>[3] = {},
  ) => {
    const rendered = renderRollingNumber(k, module, bindPart, {
      options: { value: 1234, ...options },
      ...given,
    })
    unmounts.push(rendered.unmount)
    return rendered
  }
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)
  const slots = ({ root }: RenderedRollingNumber) =>
    Array.from(root.querySelectorAll('*'), (element) => element.getAttribute('data-slot'))
  const glyphs = ({ digits }: RenderedRollingNumber) =>
    digits.map((digit) =>
      Array.from(
        digit.children,
        (glyph) =>
          (glyph.hasAttribute('data-ending-style') ? '-' : '') +
          (glyph.hasAttribute('data-starting-style') ? '+' : '') +
          glyph.textContent,
      ).join(''),
    )
  const isChanging = ({ root }: RenderedRollingNumber) => root.hasAttribute('data-changing')

  /** Every digit is animated until the returned function ends what runs then. */
  const animate = () => {
    const running: { playState: string; end: () => void; finished: Promise<void> }[] = []
    let isEnded = false
    // A browser's document does not know these animations; each element is asked for its own.
    Object.defineProperty(document, 'getAnimations', { configurable: true, value: undefined })
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => {
        let end = () => {}
        const finished = new Promise<void>((resolve) => (end = resolve))
        const animation = { playState: 'running', end, finished }
        if (!isEnded) running.push(animation)
        return isEnded ? [] : [animation]
      },
    })
    return async () => {
      isEnded = true
      for (const { end } of running.splice(0)) end()
      await pass(0)
    }
  }

  it('renders the value as text and drawn, at rest', () => {
    const rendered = render({ value: 1234.5, format: { style: 'currency', currency: 'USD' } })
    expect(rendered.value).toBe('$1,234.50')
    expect(rendered.display.textContent).toBe('$1,234.50')
    expect(rendered.display.getAttribute('aria-hidden')).toBe('true')
    expect(slots(rendered).slice(0, 7)).toEqual([
      'rolling-number-value',
      'rolling-number-display',
      'rolling-number-text',
      'rolling-number-number',
      'rolling-number-digit',
      'rolling-number-glyph',
      'rolling-number-text',
    ])
    expect(rendered.root.getAttribute('data-slot')).toBe('rolling-number')
    expect(isChanging(rendered)).toBe(false)
    expect(rendered.root.querySelector('[data-starting-style], [data-ending-style]')).toBe(null)
    expect(rendered.status).toBe(null)
    expect(
      Array.from(rendered.root.querySelectorAll('[data-type]'), (el) =>
        el.getAttribute('data-type'),
      ),
    ).toEqual([
      'currency',
      'integer',
      'group',
      'integer',
      'integer',
      'integer',
      'decimal',
      'fraction',
      'fraction',
    ])
    expect(
      rendered.digits.map((digit) => digit.style.getPropertyValue('--rolling-number-position')),
    ).toEqual(['5', '4', '3', '2', '1', '0'])
  })

  it.each([{ deferred: false }, { deferred: true }])(
    'rolls the digits that differ, one glyph out and one in (deferred: $deferred)',
    async ({ deferred }) => {
      const end = animate()
      const rendered = render({}, { deferred })
      await pass(0)
      const [outgoing] = Array.from(rendered.digits[3].children)
      rendered.update({ value: 1239 })
      await pass(0)
      expect(rendered.value).toBe('1,239')
      expect(glyphs(rendered)).toEqual(['1', '2', '3', '-4+9'])
      expect(rendered.digits[3].firstElementChild).toBe(outgoing)
      expect(rendered.root.getAttribute('data-direction')).toBe('up')
      expect(rendered.digits.map((digit) => digit.hasAttribute('data-changing'))).toEqual([
        false,
        false,
        false,
        true,
      ])
      await pass(100)
      expect(glyphs(rendered)).toEqual(['1', '2', '3', '-49'])
      expect(isChanging(rendered)).toBe(true)
      await end()
      expect(glyphs(rendered)).toEqual(['1', '2', '3', '9'])
      expect(isChanging(rendered)).toBe(false)
      expect(rendered.root.hasAttribute('data-direction')).toBe(false)
    },
  )

  it('changes the text in the step that changes the value', () => {
    const rendered = render()
    for (const value of [1235, 999, 1000.25, -3]) {
      rendered.update({ value })
      expect(rendered.value).toBe(new Intl.NumberFormat('en-US').format(value))
    }
  })

  it('ends with one glyph a digit when nothing animates', async () => {
    const rendered = render()
    rendered.update({ value: 1111 })
    expect(glyphs(rendered)).toEqual(['1', '-2+1', '-3+1', '-4+1'])
    await pass(100)
    expect(glyphs(rendered)).toEqual(['1', '1', '1', '1'])
    expect(isChanging(rendered)).toBe(false)
  })

  it('adds a place, and removes one once it has left', async () => {
    const end = animate()
    const rendered = render({ value: 99 })
    rendered.update({ value: 100 })
    expect(glyphs(rendered)).toEqual(['+1', '-9+0', '-9+0'])
    await end()
    await pass(100)
    expect(glyphs(rendered)).toEqual(['1', '0', '0'])
    animate()
    rendered.update({ value: 99 })
    await pass(100)
    expect(rendered.value).toBe('99')
    expect(rendered.root.getAttribute('data-direction')).toBe('down')
    expect(glyphs(rendered)).toEqual(['-1', '-09', '-09'])
  })

  it('has two glyphs at most, and starts again, when the value changes during a roll', async () => {
    const end = animate()
    const rendered = render({ value: 1 })
    rendered.update({ value: 2 })
    await pass(100)
    expect(glyphs(rendered)).toEqual(['-12'])
    rendered.update({ value: 3 })
    expect(glyphs(rendered)).toEqual(['-2+3'])
    rendered.update({ value: 4 })
    expect(glyphs(rendered)).toEqual(['-3+4'])
    await pass(100)
    expect(glyphs(rendered)).toEqual(['-34'])
    await end()
    expect(glyphs(rendered)).toEqual(['4'])
  })

  it('waits for the animations of the last change, not for those it cut short', async () => {
    const endFirst = animate()
    const rendered = render({ value: 1 })
    rendered.update({ value: 2 })
    await pass(100)
    rendered.update({ value: 3 })
    await endFirst()
    expect(glyphs(rendered)).toEqual(['-2+3'])
    const end = animate()
    await pass(100)
    expect(glyphs(rendered)).toEqual(['-23'])
    await end()
    expect(glyphs(rendered)).toEqual(['3'])
  })

  it('starts the first glyphs while the value changes every frame', async () => {
    animate()
    const rendered = render({ value: 10 })
    let value = 20
    const next = () => {
      requestAnimationFrame(next)
      if (value < 29) rendered.update({ value: (value += 1) })
    }
    requestAnimationFrame(next)
    rendered.update({ value })
    expect(glyphs(rendered)[0]).toBe('-1+2')
    await pass(80)
    expect(glyphs(rendered)[0]).toBe('-12')
    expect(Number(rendered.value)).toBeGreaterThan(22)
  })

  it.each([
    { trend: 'up', from: 5, to: 4, direction: 'up' },
    { trend: 'down', from: 4, to: 5, direction: 'down' },
    { trend: 'auto', from: -5, to: -4, direction: 'up' },
  ])('goes $direction from $from to $to with trend $trend', ({ trend, from, to, direction }) => {
    const rendered = render({ value: from, trend })
    rendered.update({ value: to })
    expect(rendered.root.getAttribute('data-direction')).toBe(direction)
  })

  describe('without movement', () => {
    const stubMotion = (reduce: boolean) => {
      const listeners = new Set<() => void>()
      const list = {
        matches: reduce,
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      }
      vi.stubGlobal('matchMedia', () => list)
      return (matches: boolean) => {
        list.matches = matches
        listeners.forEach((fn) => fn())
      }
    }
    const expectSwap = (rendered: RenderedRollingNumber, text: string) => {
      expect(rendered.display.textContent).toBe(text)
      expect(rendered.value).toBe(text)
      expect(isChanging(rendered)).toBe(false)
    }

    it('swaps under reduced motion, and moves again without it', () => {
      const setReduced = stubMotion(true)
      const rendered = render()
      rendered.update({ value: 1235 })
      expectSwap(rendered, '1,235')
      setReduced(false)
      rendered.update({ value: 1236 })
      expect(isChanging(rendered)).toBe(true)
      setReduced(true)
      expectSwap(rendered, '1,236')
    })

    it('swaps with animated={false}, and rolls from the last value with it', () => {
      const rendered = render({ animated: false })
      rendered.update({ value: 1235 })
      expectSwap(rendered, '1,235')
      rendered.update({ value: 1236, animated: true })
      expect(glyphs(rendered)).toEqual(['1', '2', '3', '-5+6'])
      rendered.update({ animated: false })
      expectSwap(rendered, '1,236')
    })

    it('swaps when the locale or the format changes', () => {
      const rendered = render()
      rendered.update({ locale: 'de-DE' })
      expectSwap(rendered, '1.234')
      rendered.update({ format: { minimumFractionDigits: 2 }, value: 5 })
      expectSwap(rendered, '5,00')
      rendered.update({ value: 6 })
      expect(isChanging(rendered)).toBe(true)
    })

    it('does nothing when the text stays, and counts the next direction from the value', () => {
      const format = { maximumFractionDigits: 0 }
      const rendered = render({ value: 1, format })
      rendered.update({ value: 1.4 })
      expectSwap(rendered, '1')
      rendered.update({ value: 0.2 })
      expect(rendered.root.getAttribute('data-direction')).toBe('down')
    })

    it('swaps in a hidden page', () => {
      const rendered = render()
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
      rendered.update({ value: 1235 })
      expectSwap(rendered, '1,235')
      visibility.mockReturnValue('visible')
      rendered.update({ value: 1236 })
      expect(isChanging(rendered)).toBe(true)
    })

    it('swaps in an element without a box', () => {
      let isVisible = false
      Object.defineProperty(Element.prototype, 'checkVisibility', {
        configurable: true,
        value: () => isVisible,
      })
      const rendered = render()
      rendered.update({ value: 1235 })
      expectSwap(rendered, '1,235')
      isVisible = true
      rendered.update({ value: 1236 })
      expect(isChanging(rendered)).toBe(true)
    })

    it('draws a text with bidi marks as one text in the direction of the page', () => {
      const rendered = render({ value: 5, locale: 'he-IL' })
      expect(rendered.display.getAttribute('dir')).toBe('ltr')
      rendered.update({ value: -5 })
      expect(rendered.display.hasAttribute('dir')).toBe(false)
      expectSwap(rendered, new Intl.NumberFormat('he-IL').format(-5))
      expect(slots(rendered)).toEqual([
        'rolling-number-value',
        'rolling-number-display',
        'rolling-number-text',
      ])
    })

    it.each([NaN, Infinity])('draws %s with no digit', (value) => {
      const rendered = render()
      rendered.update({ value })
      expectSwap(rendered, new Intl.NumberFormat('en-US').format(value))
      expect(rendered.digits).toEqual([])
    })
  })

  describe('announce', () => {
    const say = (rendered: RenderedRollingNumber) => rendered.status!.textContent

    it('has an empty polite, atomic region from the start and says nothing at first', async () => {
      const { status } = render({ announce: true })
      expect(status!.getAttribute('role')).toBe('status')
      expect(status!.getAttribute('aria-live')).toBe('polite')
      expect(status!.getAttribute('aria-atomic')).toBe('true')
      await pass(5000)
      expect(status!.textContent).toBe('')
    })

    it('says the last value of a burst, after the delay, and empties the region', async () => {
      const rendered = render({ announce: true, format: { style: 'currency', currency: 'USD' } })
      const said: string[] = []
      const observer = new MutationObserver(() => said.push(say(rendered)!))
      observer.observe(rendered.status!, { childList: true, characterData: true, subtree: true })
      for (const value of [1235, 1236, 1237]) {
        rendered.update({ value })
        await pass(900)
      }
      expect(said).toEqual([])
      await pass(100)
      expect(said).toEqual(['$1,237.00'])
      await pass(7000)
      expect(said).toEqual(['$1,237.00', ''])
      observer.disconnect()
    })

    it('empties the region while the value goes on changing', async () => {
      const rendered = render({ announce: true })
      rendered.update({ value: 1235 })
      await pass(1000)
      expect(say(rendered)).toBe('1,235')
      for (let value = 1236; value < 1263; value += 1) {
        rendered.update({ value })
        await pass(250)
      }
      expect(say(rendered)).toBe('1,235')
      rendered.update({ value: 1263 })
      await pass(250)
      expect(say(rendered)).toBe('')
    })

    it('follows announceDelay', async () => {
      const rendered = render({ announce: true, announceDelay: 200 })
      rendered.update({ value: 1 })
      await pass(199)
      expect(say(rendered)).toBe('')
      await pass(1)
      expect(say(rendered)).toBe('1')
    })

    it('says a value that changes without movement', async () => {
      const rendered = render({ announce: true, animated: false })
      rendered.update({ value: 1 })
      await pass(1000)
      expect(say(rendered)).toBe('1')
    })

    it('says nothing for another format, or for a value that reads the same', async () => {
      const rendered = render({ announce: true, format: { maximumFractionDigits: 0 } })
      rendered.update({ value: 1234.1 })
      rendered.update({ locale: 'de-DE' })
      await pass(2000)
      expect(say(rendered)).toBe('')
      rendered.update({ value: 1235 })
      await pass(2000)
      expect(say(rendered)).toBe('1.235')
    })

    it('says nothing once announce is off', async () => {
      const rendered = render({ announce: true })
      const status = rendered.status!
      rendered.update({ value: 1 })
      rendered.update({ announce: false })
      expect(rendered.status).toBe(null)
      await pass(2000)
      expect(status.textContent).toBe('')
    })
  })

  it('formats in en-US until hydrated and then in the runtime locale, with no movement', () => {
    const german = Intl.NumberFormat
    vi.spyOn(Intl, 'NumberFormat').mockImplementation(function NumberFormat(locale, options) {
      return new german(locale ?? 'de-DE', options)
    } as never)
    const rendered = render({ locale: undefined, format: { minimumFractionDigits: 3 } })
    expect(rendered.display.textContent).toBe('1,234.000')
    rendered.instance.hydrated()
    expect(rendered.display.textContent).toBe('1.234,000')
    expect(rendered.value).toBe('1.234,000')
    expect(isChanging(rendered)).toBe(false)
  })

  it('renders the same on the server', () => {
    const server = render({ announce: true }, { env: 'server' })
    const html = server.root.outerHTML
    server.unmount()
    expect(html).toBe(render({ announce: true }).root.outerHTML)
  })

  it('goes on after its parts were unbound and bound again during a roll', async () => {
    animate()
    const rendered = render()
    rendered.update({ value: 1235 })
    rendered.rebind()
    expect(glyphs(rendered)).toEqual(['1', '2', '3', '5'])
    rendered.update({ value: 1236 })
    expect(glyphs(rendered)).toEqual(['1', '2', '3', '-5+6'])
  })

  it('leaves no timer behind', async () => {
    const rendered = render({ announce: true })
    rendered.update({ value: 1235 })
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    rendered.unmount()
    const { drawn } = rendered.instance.view(undefined).state
    // The frame every number shares is not canceled; it runs nothing.
    await pass(20)
    expect(vi.getTimerCount()).toBe(0)
    expect(rendered.instance.view(undefined).state.drawn).toBe(drawn)
  })
})
