import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderRollingNumber } from './rolling-number-fixture'

const EUR = { style: 'currency', currency: 'EUR' } as const
const NUMBERS: { locale: string; value: number; format?: Intl.NumberFormatOptions }[] = [
  { locale: 'en-US', value: -1234.5, format: { style: 'currency', currency: 'USD' } },
  {
    locale: 'en-US',
    value: -1234.5,
    format: { style: 'currency', currency: 'USD', currencySign: 'accounting' },
  },
  { locale: 'en-US', value: -0.12, format: { style: 'percent' } },
  { locale: 'en-US', value: 1234567, format: { notation: 'compact' } },
  { locale: 'de-DE', value: 1234567.5, format: EUR },
  { locale: 'en-IN', value: 1234567.5 },
  { locale: 'ar-EG', value: 1234567.5 },
  { locale: 'ar-EG', value: -1234567.5 },
  { locale: 'ar-EG', value: 0.12, format: { style: 'percent' } },
  { locale: 'fa-IR', value: 1234567.5 },
  { locale: 'fa-IR', value: 1234, format: { style: 'currency', currency: 'IRR' } },
  { locale: 'he-IL', value: 1234567.5 },
  { locale: 'he-IL', value: -1234567.5 },
  { locale: 'he-IL', value: 1234.5, format: { style: 'currency', currency: 'ILS' } },
  { locale: 'zh-CN-u-nu-hanidec', value: 1234567.5 },
]

const getTextBox = (node: Node, start = 0, end = node.textContent!.length) => {
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, end)
  return range.getBoundingClientRect()
}

/** The visible characters from left to right. */
function readOrder(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const seen: { center: number; char: string }[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    let at = 0
    for (const char of node.data) {
      const box = getTextBox(node, at, (at += char.length))
      if (box.width > 0 && char.trim()) seen.push({ center: (box.left + box.right) / 2, char })
    }
  }
  return seen
    .sort((a, b) => a.center - b.center)
    .map(({ char }) => char)
    .join('')
}

describe.skipIf(typeof document === 'undefined')('RollingNumber in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/rolling-number')
  let bindPart: typeof import('../src/primitive').bindPart
  let browser: typeof import('vitest/browser')
  let box: HTMLElement
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/rolling-number')
    bindPart = (await import('../src/primitive')).bindPart
    browser = await import('vitest/browser')
  })
  beforeEach(() => {
    box = document.createElement('p')
    document.body.append(box)
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
  })

  const render = (options: Record<string, unknown>) => {
    const rendered = renderRollingNumber(k, module, bindPart, { options, container: box })
    cleanups.push(rendered.unmount)
    return rendered
  }
  const addStyle = (css: string) => {
    const style = document.createElement('style')
    style.textContent = css
    document.head.append(style)
    cleanups.push(() => style.remove())
  }
  const MOTION =
    '[data-slot=rolling-number-glyph]{transition:translate 120ms linear,opacity 120ms linear}' +
    '[data-direction=up] [data-starting-style]{translate:0 1em;opacity:0}' +
    '[data-direction=up] [data-ending-style]{translate:0 -1em;opacity:0}'

  it.each(
    NUMBERS.flatMap((number) => [
      { ...number, dir: 'ltr' },
      { ...number, dir: 'rtl' },
    ]),
  )(
    'draws $value ($format) in $locale in the order of the unsplit text, in a page that is $dir',
    ({ dir, ...options }) => {
      box.dir = dir
      const { display } = render(options)
      const plain = document.createElement('p')
      // A number with no right-to-left text reads as in its locale, whatever the page.
      plain.dir = display.dir || dir
      const text = document.createElement('span')
      text.textContent = new Intl.NumberFormat(options.locale, options.format).format(options.value)
      plain.append(text)
      document.body.append(plain)
      expect(readOrder(display)).toBe(readOrder(text))
      expect(readOrder(display).length).toBeGreaterThan(1)
    },
  )

  it.each(['16px/1.5 serif', '32px/1 sans-serif', 'italic 40px/1.4 serif', '200%/2 monospace'])(
    'sits on the baseline of the text around it, also while it rolls, in %s',
    (font) => {
      box.style.font = font
      box.append('5')
      const { height } = box.getBoundingClientRect()
      const rendered = render({ value: 5 })
      const expectAligned = () => {
        const around = getTextBox(box.firstChild!)
        for (const glyph of rendered.glyphs) {
          const own = getTextBox(glyph.firstChild!)
          expect(own.top).toBeCloseTo(around.top, 1)
          expect(own.bottom).toBeCloseTo(around.bottom, 1)
        }
        expect(box.getBoundingClientRect().height).toBeCloseTo(height, 1)
      }
      expectAligned()
      rendered.update({ value: 6 })
      expect(rendered.glyphs).toHaveLength(2)
      expect(rendered.glyphs[0].getBoundingClientRect().left).toBeCloseTo(
        rendered.glyphs[1].getBoundingClientRect().left,
        1,
      )
      expectAligned()
    },
  )

  it.each([{ isRolling: false }, { isRolling: true }])(
    'is copied once, as the newest value (rolling: $isRolling)',
    async ({ isRolling }) => {
      addStyle(MOTION.replaceAll('120ms', '60s'))
      box.append('Total ')
      const rendered = render({ value: 1235, format: { style: 'currency', currency: 'USD' } })
      box.append(' today')
      if (isRolling) rendered.update({ value: 1240 })
      const text = isRolling ? 'Total $1,240.00 today' : 'Total $1,235.00 today'
      getSelection()!.selectAllChildren(box)
      expect(getSelection()!.toString()).toBe(text)
      const area = document.createElement('textarea')
      document.body.append(area)
      await browser.userEvent.copy()
      area.focus()
      await browser.userEvent.paste()
      expect(area.value).toBe(text)
      expect(rendered.glyphs.length).toBe(isRolling ? 8 : 6)
    },
  )

  it('plays both glyphs and ends with one', async () => {
    addStyle(MOTION.replaceAll('120ms', '60s'))
    const rendered = render({ value: 99 })
    const started = new Set<string>()
    box.addEventListener('transitionrun', (event) => {
      const glyph = event.target as HTMLElement
      started.add((glyph.hasAttribute('data-ending-style') ? '-' : '+') + glyph.textContent)
    })
    rendered.update({ value: 100 })
    expect(rendered.glyphs).toHaveLength(5)
    await vi.waitFor(() => expect(started).toEqual(new Set(['-9', '+1', '+0'])))
    expect(rendered.root.hasAttribute('data-changing')).toBe(true)
    for (const animation of rendered.root.getAnimations({ subtree: true })) animation.finish()
    await vi.waitFor(() => expect(rendered.root.hasAttribute('data-changing')).toBe(false))
    expect(rendered.glyphs.map((glyph) => glyph.textContent)).toEqual(['1', '0', '0'])
    expect(rendered.glyphs.map((glyph) => getComputedStyle(glyph).opacity)).toEqual(['1', '1', '1'])
  })

  it('keeps a place until its last glyph has left', async () => {
    addStyle(MOTION.replaceAll('direction=up', 'direction=down'))
    const rendered = render({ value: 100 })
    const ended = vi.fn()
    rendered.digits[0].addEventListener('transitionend', ended)
    rendered.update({ value: 99 })
    expect(rendered.digits).toHaveLength(3)
    await vi.waitFor(() => expect(rendered.digits).toHaveLength(2))
    expect(ended).toHaveBeenCalled()
  })

  it('ends with one glyph when no CSS moves them', async () => {
    const rendered = render({ value: 1 })
    rendered.update({ value: 2 })
    expect(rendered.glyphs).toHaveLength(2)
    await vi.waitFor(() => expect(rendered.glyphs).toHaveLength(1))
    expect(rendered.display.textContent).toBe('2')
  })

  it('paints no digit with two glyphs when no CSS moves them', async () => {
    const rendered = render({ value: 8 })
    const paint = () =>
      new Promise<string>((resolve) => {
        requestAnimationFrame(() => setTimeout(() => resolve(rendered.display.textContent!)))
      })
    expect(await paint()).toBe('8')
    rendered.update({ value: 1 })
    expect(rendered.display.textContent).toBe('81')
    expect([await paint(), await paint(), await paint()]).toEqual(['1', '1', '1'])
  })

  it.each([{ when: 'before' }, { when: 'after' }])(
    'does not wait for an animation that is paused $when it starts',
    async ({ when }) => {
      addStyle(
        '@keyframes roll{from{opacity:0}}' +
          '[data-changing]>[data-slot=rolling-number-glyph]{animation:roll 60s both}' +
          '.held *{animation-play-state:paused!important}',
      )
      const rendered = render({ value: 1 })
      box.classList.toggle('held', when === 'before')
      rendered.update({ value: 2 })
      const getStates = () =>
        rendered.root.getAnimations({ subtree: true }).map(({ playState }) => playState)
      if (when === 'after') {
        await vi.waitFor(() => expect(getStates()).toEqual(['running', 'running']))
        await new Promise((resolve) => setTimeout(resolve, 1200))
        expect(rendered.glyphs).toHaveLength(2)
        box.classList.add('held')
      }
      expect(getStates()).toEqual(['paused', 'paused'])
      await vi.waitFor(() => expect(rendered.glyphs).toHaveLength(1), 5000)
      expect(rendered.root.hasAttribute('data-changing')).toBe(false)
    },
  )

  it('looks up the animations of all the numbers that change together at once', async () => {
    addStyle(MOTION)
    const numbers = Array.from({ length: 20 }, () => render({ value: 1111 }))
    const lookups = [
      vi.spyOn(Element.prototype, 'getAnimations'),
      vi.spyOn(Document.prototype, 'getAnimations'),
    ]
    cleanups.push(() => lookups.forEach((lookup) => lookup.mockRestore()))
    for (const number of numbers) number.update({ value: 2222 })
    await vi.waitFor(() => expect(box.querySelectorAll('[data-ending-style]')).toHaveLength(80))
    await vi.waitFor(() => expect(box.querySelector('[data-changing]')).toBe(null))
    expect(numbers.map(({ display }) => display.textContent)).toEqual(Array(20).fill('2,222'))
    const count = lookups.reduce((sum, lookup) => sum + lookup.mock.calls.length, 0)
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThan(20)
  })

  it('does not wait for a finished animation that keeps its end style', async () => {
    addStyle(
      '@keyframes roll{from{opacity:0}}[data-slot=rolling-number-glyph]{animation:roll 50ms both}',
    )
    const rendered = render({ value: 1 })
    rendered.update({ value: 2 })
    await vi.waitFor(() => expect(rendered.glyphs).toHaveLength(1))
  })

  it('swaps the glyph in a hidden element', () => {
    addStyle(MOTION)
    const rendered = render({ value: 1 })
    box.style.display = 'none'
    rendered.update({ value: 2 })
    expect(rendered.glyphs.map((glyph) => glyph.textContent)).toEqual(['2'])
    box.style.display = ''
    rendered.update({ value: 3 })
    expect(rendered.glyphs).toHaveLength(2)
  })
})
