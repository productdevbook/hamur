import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM, mockRuntimeLocale } from '#test-utils'
import { act, fireEvent, waitFor } from '@mui/internal-test-utils'
import { setReducedMotion, stubReducedMotion } from '../neutral/media'
import { frames, settle, tick } from '../neutral/timing'
import {
  RollingNumber,
  Scene,
  byTestId,
  digits,
  display,
  enableAnimations,
  format,
  glyphs,
  gone,
  hold,
  marked,
  ported,
  record,
  root,
  run,
  status,
  texts,
  shown,
  value,
} from './fixtures'

/**
 * The behavior tests of RollingNumber. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 */

// A custom element takes no `render` prop and no function as `className`.
const customElementParts = customElements.get('hamur-rolling-number') != null

const USD = { style: 'currency', currency: 'USD' } as const

describe.skipIf(!ported)('<RollingNumber />', () => {
  const renderer = createRenderer()
  const { renderToString } = renderer
  /** `setProps` here adds to the props given before, and waits for the parts to follow. */
  const render = async (...args: Parameters<typeof renderer.render>) => {
    const result = await renderer.render(...args)
    let current = {}
    const setProps = async (next: object) => {
      await result.setProps((current = { ...current, ...next }))
      await settle()
    }
    return { ...result, setProps }
  }

  describe('on a clock', () => {
    beforeEach(() => {
      vi.useFakeTimers({
        toFake: [
          'setTimeout',
          'clearTimeout',
          'Date',
          'performance',
          'requestAnimationFrame',
          'cancelAnimationFrame',
        ],
      })
    })
    afterEach(() => {
      vi.useRealTimers()
      vi.unstubAllGlobals()
    })

    /** Long enough for a roll that nothing animates. */
    const rest = () => tick(100)

    describe('markup', () => {
      it('renders the value as text beside a hidden drawing of one glyph a digit', async () => {
        await render(<Scene value={-1234.5} format={USD} />)

        expect(root()).toHaveAttribute('data-slot', 'rolling-number')
        expect(value().textContent).toBe('-$1,234.50')
        expect(value().style.position).toBe('absolute')
        expect(value().style.width).toBe('1px')
        expect(value()).not.toHaveAttribute('aria-hidden')
        expect(display()).toHaveAttribute('aria-hidden', 'true')
        expect(display()).toHaveAttribute('dir', 'ltr')
        expect(display().textContent).toBe('-$1,234.50')
        expect(value().parentElement).toBe(root())
        expect(display().parentElement).toBe(root())
        expect(run()).toHaveAttribute('dir', 'ltr')
        expect(run()!.textContent).toBe('1,234.50')
        expect(digits().map((digit) => digit.getAttribute('data-type'))).toEqual([
          'integer',
          'integer',
          'integer',
          'integer',
          'fraction',
          'fraction',
        ])
        expect(
          digits().map((digit) => digit.style.getPropertyValue('--rolling-number-position').trim()),
        ).toEqual(['5', '4', '3', '2', '1', '0'])
        expect(texts().map((text) => [text.getAttribute('data-type'), text.textContent])).toEqual([
          ['minusSign', '-'],
          ['currency', '$'],
          ['group', ','],
          ['decimal', '.'],
        ])
        expect(digits().every((digit) => digit.parentElement === run())).toBe(true)
        for (const glyph of glyphs()) {
          expect(glyph.parentElement).toHaveAttribute('data-slot', 'rolling-number-digit')
          expect(glyph).not.toHaveAttribute('data-starting-style')
          expect(glyph).not.toHaveAttribute('data-ending-style')
        }
        expect(root()).not.toHaveAttribute('data-changing')
        expect(root()).not.toHaveAttribute('data-direction')
        expect(gone(status())).toBe(true)
        expect(root().querySelector('[tabindex]')).toBeNull()
        expect(root()).not.toHaveAttribute('tabindex')
      })

      it.each([
        { name: 'a currency', locale: 'en-US', number: 1234.5, options: USD },
        {
          name: 'an accounting negative',
          locale: 'en-US',
          number: -1234.5,
          options: { ...USD, currencySign: 'accounting' },
        },
        { name: 'a percentage', locale: 'en-US', number: -0.12, options: { style: 'percent' } },
        {
          name: 'a compact number',
          locale: 'en-US',
          number: 1234567,
          options: { notation: 'compact' },
        },
        {
          name: 'euros in German',
          locale: 'de-DE',
          number: 1234567.5,
          options: { style: 'currency', currency: 'EUR' },
        },
        { name: 'Indian groups', locale: 'en-IN', number: 1234567.5, options: undefined },
        { name: 'Arabic digits', locale: 'ar-EG', number: 1234567.5, options: undefined },
        {
          name: 'Chinese decimal digits',
          locale: 'zh-CN-u-nu-hanidec',
          number: 1234.5,
          options: undefined,
        },
      ] as const)('shows $name as Intl formats it', async ({ locale, number, options }) => {
        await render(<Scene value={number} locale={locale} format={options} />)
        const text = format(number, locale, options)

        expect(value().textContent).toBe(text)
        expect(display().textContent).toBe(text)
        expect(digits().length).toBeGreaterThan(0)
        expect(glyphs()).toHaveLength(digits().length)
      })

      it.each([
        { locale: 'he-IL', number: -1234.5, next: -1235.5 },
        { locale: 'ar-EG', number: -1234.5, next: -1235.5 },
      ])(
        'draws a $locale text with bidi controls as one text that does not roll',
        async ({ locale, number, next }) => {
          const { setProps } = await render(<Scene value={number} locale={locale} />)
          const expectPlain = (amount: number) => {
            const text = format(amount, locale)
            expect(value().textContent).toBe(text)
            expect(display().textContent).toBe(text)
            expect(display()).not.toHaveAttribute('dir')
            expect(texts().map((part) => part.getAttribute('data-type'))).toEqual(['literal'])
            expect(digits()).toHaveLength(0)
            expect(gone(run())).toBe(true)
            expect(root()).not.toHaveAttribute('data-changing')
          }
          expectPlain(number)

          await setProps({ value: next })

          expectPlain(next)
        },
      )

      it.each([{ number: Number.NaN }, { number: Number.POSITIVE_INFINITY }])(
        'draws $number as Intl gives it, with no digits',
        async ({ number }) => {
          const { setProps } = await render(<Scene value={5} />)

          await setProps({ value: number })

          expect(value().textContent).toBe(format(number))
          expect(display().textContent).toBe(format(number))
          expect(digits()).toHaveLength(0)
          expect(gone(run())).toBe(true)
        },
      )

      it.skipIf(customElementParts)(
        'renders spans and a bdi, and keeps the parts when the Root is rendered through render',
        async () => {
          const { unmount } = await render(<Scene value={12} />)
          expect(root().tagName).toBe('SPAN')
          expect(run()!.tagName).toBe('BDI')
          for (const element of [value(), display(), ...digits(), ...glyphs()]) {
            expect(element.tagName).toBe('SPAN')
          }
          await unmount()

          await render(<Scene value={12} render={<strong />} />)
          expect(root().tagName).toBe('STRONG')
          expect(value().textContent).toBe('12')
          expect(shown()).toEqual(['1', '2'])
        },
      )

      it.skipIf(customElementParts)('hands className and style its state', async () => {
        const { setProps } = await render(
          <Scene
            value={1}
            className={(state: any) => `${state.changing}-${state.direction}`}
            style={(state: any) => ({ order: state.changing ? 2 : 1 })}
          />,
        )
        expect(root()).toHaveAttribute('class', 'false-undefined')
        expect(root().style.order).toBe('1')

        await setProps({ value: 2 })
        expect(root()).toHaveAttribute('class', 'true-up')
        expect(root().style.order).toBe('2')

        await rest()
        expect(root()).toHaveAttribute('class', 'false-undefined')
      })

      it('passes other attributes to the Root', async () => {
        await render(<Scene value={1} id="total" data-extra="yes" />)

        expect(root()).toHaveAttribute('id', 'total')
        expect(root()).toHaveAttribute('data-extra', 'yes')
      })
    })

    describe('a change of value', () => {
      it('puts the new value in the text at once and rolls only the digits that differ', async () => {
        const { setProps } = await render(<Scene value={1234} />)
        const before = digits()

        await setProps({ value: 1245 })

        expect(value().textContent).toBe('1,245')
        expect(digits()).toEqual(before)
        expect(digits().map(marked)).toEqual([['1'], ['2'], ['-3', '+4'], ['-4', '+5']])
        expect(digits().map((digit) => digit.hasAttribute('data-changing'))).toEqual([
          false,
          false,
          true,
          true,
        ])
        expect(root()).toHaveAttribute('data-changing', '')
        expect(root()).toHaveAttribute('data-direction', 'up')

        await rest()

        expect(digits()).toEqual(before)
        expect(digits().map(marked)).toEqual([['1'], ['2'], ['4'], ['5']])
        expect(display().textContent).toBe('1,245')
        expect(root().querySelector('[data-changing]')).toBeNull()
        expect(root()).not.toHaveAttribute('data-changing')
        expect(root()).not.toHaveAttribute('data-direction')
      })

      it('keeps the old glyph until the digit’s animations have finished', async () => {
        enableAnimations()
        const { setProps } = await render(<Scene value={1} />)

        await setProps({ value: 2 })
        const end = hold(digits()[0])
        await tick(1000)

        expect(marked(root())).toEqual(['-1', '2'])
        expect(root()).toHaveAttribute('data-changing', '')

        await end()

        expect(marked(root())).toEqual(['2'])
        expect(root()).not.toHaveAttribute('data-changing')
      })

      it.each([
        { name: 'auto, growing', from: 5, to: 7, trend: 'auto', direction: 'up' },
        { name: 'auto, shrinking', from: 7, to: 5, trend: 'auto', direction: 'down' },
        {
          name: 'auto, a negative that shrinks',
          from: -5,
          to: -7,
          trend: 'auto',
          direction: 'down',
        },
        { name: 'up, shrinking', from: 7, to: 5, trend: 'up', direction: 'up' },
        { name: 'down, growing', from: 5, to: 7, trend: 'down', direction: 'down' },
      ])('goes $direction by trend $name', async ({ from, to, trend, direction }) => {
        const { setProps } = await render(<Scene value={from} trend={trend} />)

        await setProps({ value: to })

        expect(root()).toHaveAttribute('data-direction', direction)
      })

      it('adds a hundreds digit from 99 to 100 and keeps the other two', async () => {
        const { setProps } = await render(<Scene value={99} />)
        const [tens, ones] = digits()

        await setProps({ value: 100 })

        expect(digits()).toHaveLength(3)
        expect(digits().slice(1)).toEqual([tens, ones])
        expect(digits().map(marked)).toEqual([['+1'], ['-9', '+0'], ['-9', '+0']])

        await rest()
        expect(shown()).toEqual(['1', '0', '0'])
        expect(digits().slice(1)).toEqual([tens, ones])
      })

      it('lets a digit that is no longer in the number leave before it is removed', async () => {
        const { setProps } = await render(<Scene value={100} />)
        const [hundreds, tens, ones] = digits()

        await setProps({ value: 99 })

        expect(digits()).toEqual([hundreds, tens, ones])
        expect(marked(hundreds)).toEqual(['-1'])
        expect(root()).toHaveAttribute('data-direction', 'down')

        await rest()
        expect(digits()).toEqual([tens, ones])
        expect(shown()).toEqual(['9', '9'])
      })

      it('keeps a group separator until the digits before it have left', async () => {
        enableAnimations()
        const { setProps } = await render(<Scene value={1000} />)

        await setProps({ value: 999 })
        const thousands = digits()[0]
        const end = hold(thousands)
        await tick(1000)

        expect(value().textContent).toBe('999')
        expect(digits()).toHaveLength(4)
        expect(display().textContent).toBe('1,999')

        await end()

        expect(digits()).toHaveLength(3)
        expect(display().textContent).toBe('999')
      })

      it('swaps a sign with no digit changing without movement', async () => {
        const { setProps } = await render(<Scene value={5} />)

        await setProps({ value: -5 })

        expect(value().textContent).toBe('-5')
        expect(display().textContent).toBe('-5')
        expect(marked(root())).toEqual(['5'])
        expect(root()).not.toHaveAttribute('data-changing')
        expect(root()).not.toHaveAttribute('data-direction')
      })

      it('holds two glyphs at most when the value changes again during a roll', async () => {
        const { setProps } = await render(<Scene value={1} />)

        await setProps({ value: 2 })
        await setProps({ value: 3 })

        expect(value().textContent).toBe('3')
        expect(marked(root())).toEqual(['-2', '+3'])

        await rest()
        expect(marked(root())).toEqual(['3'])
      })

      it('rolls every change of a run of changes', async () => {
        const { setProps } = await render(<Scene value={1} />)

        for (const next of [2, 3, 4]) {
          await setProps({ value: next })
          expect(marked(root())).toEqual([`-${next - 1}`, `+${next}`])
          await rest()
          expect(marked(root())).toEqual([String(next)])
        }
      })
    })

    describe('no movement', () => {
      /** The change is drawn with one glyph a digit, at once. */
      const expectSwapped = (text: string) => {
        expect(value().textContent).toBe(text)
        expect(display().textContent).toBe(text)
        expect(glyphs()).toHaveLength(digits().length)
        expect(root().querySelector('[data-starting-style],[data-ending-style]')).toBeNull()
        expect(root()).not.toHaveAttribute('data-changing')
        expect(root()).not.toHaveAttribute('data-direction')
      }

      it('swaps under reduced motion, and rolls again without it', async () => {
        stubReducedMotion(true)
        const { setProps } = await render(<Scene value={1} />)

        await setProps({ value: 2 })
        expectSwapped('2')

        await setReducedMotion(false)
        await setProps({ value: 3 })
        expect(marked(root())).toEqual(['-2', '+3'])
      })

      it('ends a roll when reduced motion is turned on during it', async () => {
        stubReducedMotion(false)
        const { setProps } = await render(<Scene value={1} />)
        await setProps({ value: 2 })
        expect(marked(root())).toEqual(['-1', '+2'])

        await setReducedMotion(true)
        await settle()

        expectSwapped('2')
      })

      it('swaps with animated={false}, and rolls from the last value with it', async () => {
        const { setProps } = await render(<Scene value={1} animated={false} />)

        await setProps({ value: 2 })
        expectSwapped('2')

        await setProps({ animated: true })
        await setProps({ value: 3 })
        expect(marked(root())).toEqual(['-2', '+3'])
      })

      it('ends a roll when animated is set to false during it', async () => {
        const { setProps } = await render(<Scene value={1} />)
        await setProps({ value: 2 })
        expect(marked(root())).toEqual(['-1', '+2'])

        await setProps({ animated: false })

        expectSwapped('2')
      })

      it('swaps when the locale changes, along with the value', async () => {
        const { setProps } = await render(<Scene value={1234.5} />)

        await setProps({ locale: 'de-DE' })
        expectSwapped(format(1234.5, 'de-DE'))

        await setProps({ locale: 'en-IN', value: 1235.5 })
        expectSwapped(format(1235.5, 'en-IN'))
      })

      it('swaps when the format changes, along with the value', async () => {
        const { setProps } = await render(<Scene value={12} />)

        await setProps({ format: USD })
        expectSwapped('$12.00')

        await setProps({ format: { minimumFractionDigits: 1 }, value: 13 })
        expectSwapped('13.0')
      })

      it('does nothing while the text stays, and takes the next direction from the value', async () => {
        const { setProps } = await render(
          <Scene value={5.4} format={{ maximumFractionDigits: 0 }} />,
        )

        await setProps({ value: 5.1 })
        expectSwapped('5')

        await setProps({ value: 6 })
        expect(root()).toHaveAttribute('data-direction', 'up')
      })

      it('swaps in a hidden page', async () => {
        const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
        onTestFinished(() => state.mockRestore())
        const { setProps } = await render(<Scene value={1} />)

        await setProps({ value: 2 })

        expectSwapped('2')
      })
    })

    describe('announce', () => {
      const spoken = () => status()!.textContent

      it('has no status region without announce, and says nothing', async () => {
        const { setProps } = await render(<Scene value={1} />)

        await setProps({ value: 2 })
        await tick(1000)

        expect(gone(status())).toBe(true)
        expect(root().querySelector('[aria-live]:not([hidden])')).toBeNull()
      })

      it('mounts an empty polite, atomic, hidden region and never says the first value', async () => {
        await render(<Scene value={1} announce />)
        const region = status()!

        expect(region).toHaveAttribute('role', 'status')
        expect(region).toHaveAttribute('aria-live', 'polite')
        expect(region).toHaveAttribute('aria-atomic', 'true')
        expect(region.style.position).toBe('absolute')
        expect(region.closest('[aria-hidden]')).toBeNull()
        const seen = record(region)
        await tick(10_000)
        expect(seen).toEqual([])
        expect(spoken()).toBe('')
      })

      it('says the formatted number after 1000 ms and empties the region 7 seconds later', async () => {
        const { setProps } = await render(<Scene value={1} format={USD} announce />)

        await setProps({ value: 1234 })
        await tick(999)
        expect(spoken()).toBe('')
        await tick(1)
        expect(spoken()).toBe('$1,234.00')

        await tick(6999)
        expect(spoken()).toBe('$1,234.00')
        await tick(1)
        expect(spoken()).toBe('')
      })

      it('says only the last value of a burst', async () => {
        const { setProps } = await render(<Scene value={1} announce />)
        const seen = record(status()!)

        await setProps({ value: 2 })
        await tick(600)
        await setProps({ value: 3 })
        await tick(600)
        expect(seen).toEqual([])
        await tick(400)

        expect(seen).toEqual(['3'])
      })

      it('follows announceDelay', async () => {
        const { setProps } = await render(<Scene value={1} announce announceDelay={3000} />)

        await setProps({ value: 2 })
        await tick(2999)
        expect(spoken()).toBe('')
        await tick(1)

        expect(spoken()).toBe('2')
      })

      it('says a value that changes under reduced motion', async () => {
        stubReducedMotion(true)
        const { setProps } = await render(<Scene value={1} announce />)

        await setProps({ value: 2 })
        await tick(1000)

        expect(spoken()).toBe('2')
      })

      it('says nothing for another locale or format, or for a value that reads the same', async () => {
        const { setProps } = await render(
          <Scene value={5.4} format={{ maximumFractionDigits: 0 }} announce />,
        )
        const seen = record(status()!)

        await setProps({ value: 5.1 })
        await tick(1000)
        await setProps({ format: USD })
        await tick(1000)
        await setProps({ locale: 'de-DE' })
        await tick(1000)

        expect(seen).toEqual([])
      })

      it('says the changes made once announce is turned on', async () => {
        const { setProps } = await render(<Scene value={1} />)

        await setProps({ announce: true })
        await tick(1000)
        expect(spoken()).toBe('')

        await setProps({ value: 2 })
        await tick(1000)
        expect(spoken()).toBe('2')
      })

      it('drops the pending value once announce is turned off', async () => {
        const { setProps } = await render(<Scene value={1} announce />)

        await setProps({ value: 2 })
        await setProps({ announce: false })
        await setProps({ announce: true })
        await tick(1000)

        expect(spoken()).toBe('')
      })
    })
  })

  describe('the runtime locale', () => {
    it('is used once the page runs, when no locale is given', async () => {
      mockRuntimeLocale('de-DE')
      await render(
        <RollingNumber data-testid="root" value={1234.5} format={{ minimumFractionDigits: 2 }} />,
      )
      await settle()

      expect(value().textContent).toBe('1.234,50')
      expect(display().textContent).toBe('1.234,50')
      expect(root()).not.toHaveAttribute('data-changing')
    })
  })

  // The web package has no server renderer: its suite skips describes of this name.
  describe('server-side rendering', () => {
    it('renders the value as text and one glyph a digit, in en-US without a locale', async () => {
      mockRuntimeLocale('de-DE')
      const { container } = await renderToString(
        <RollingNumber
          data-testid="root"
          value={1234.5}
          format={{ minimumFractionDigits: 3 }}
          announce
        />,
      )
      const find = (name: string) =>
        Array.from(container.querySelectorAll(`[data-slot="rolling-number-${name}"]`))

      expect(find('value')[0].textContent).toBe('1,234.500')
      expect(find('display')[0].textContent).toBe('1,234.500')
      expect(find('display')[0].getAttribute('aria-hidden')).toBe('true')
      expect(find('glyph')).toHaveLength(7)
      expect(find('status')[0].textContent).toBe('')
      expect(
        container.querySelector('[data-changing],[data-direction],[data-starting-style]'),
      ).toBeNull()
    })

    it('leaves nothing of the server’s number in a runtime locale that has no separator', async () => {
      mockRuntimeLocale('es-ES')
      const { hydrate, container } = await renderToString(
        <RollingNumber data-testid="root" value={1234} />,
      )
      expect(container.textContent).toBe('1,2341,234')

      await hydrate()
      await settle()

      expect(value().textContent).toBe('1234')
      expect(display().textContent).toBe('1234')
    })

    it('hydrates without an error or a warning, takes the runtime locale and then rolls', async () => {
      mockRuntimeLocale('de-DE')
      function Toggled() {
        const [number, setNumber] = React.useState(1)
        return (
          <div>
            <button type="button" data-testid="next" onClick={() => setNumber(2)}>
              Next
            </button>
            <RollingNumber
              data-testid="root"
              value={number}
              format={{ minimumFractionDigits: 1 }}
            />
          </div>
        )
      }
      const { hydrate } = await renderToString(<Toggled />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(value().textContent).toBe('1,0')
      expect(display().textContent).toBe('1,0')
      expect(root()).not.toHaveAttribute('data-changing')

      const seen = record(display())
      await act(async () => {
        fireEvent.click(byTestId('next'))
      })
      await waitFor(() => expect(display().textContent).toBe('2,0'))
      expect(seen).toContain('12,0')
    })
  })

  describe.skipIf(isJSDOM)('in a browser', () => {
    const browser = async () => (await import('vitest/browser')).userEvent

    const addStyle = (css: string) => {
      const style = document.createElement('style')
      style.textContent = css
      document.head.append(style)
      onTestFinished(() => style.remove())
    }
    const motion = (duration: string) => {
      const glyph = '[data-slot="rolling-number-glyph"]'
      addStyle(
        `${glyph}{transition:translate ${duration} linear,opacity ${duration} linear}` +
          '[data-direction=up] [data-starting-style],[data-direction=down] [data-ending-style]{translate:0 1em;opacity:0}' +
          '[data-direction=up] [data-ending-style],[data-direction=down] [data-starting-style]{translate:0 -1em;opacity:0}',
      )
      enableAnimations()
    }
    const running = () => root().getAnimations({ subtree: true })

    it('plays both glyphs and ends with one once the transition has', async () => {
      motion('60s')
      const { setProps } = await render(<Scene value={99} />)

      await setProps({ value: 100 })

      await waitFor(() => expect(running().length).toBeGreaterThanOrEqual(5))
      expect(marked(root())).toEqual(['1', '-9', '0', '-9', '0'])
      expect(root()).toHaveAttribute('data-changing', '')

      running().forEach((animation) => animation.finish())

      await waitFor(() => expect(marked(root())).toEqual(['1', '0', '0']))
      expect(root()).not.toHaveAttribute('data-changing')
    })

    it('ends with one glyph when no CSS moves them', async () => {
      enableAnimations()
      const { setProps } = await render(<Scene value={1} />)

      await setProps({ value: 2 })

      await waitFor(() => expect(root()).not.toHaveAttribute('data-changing'))
      expect(marked(root())).toEqual(['2'])
    })

    it('paints no digit with two glyphs when no CSS moves them', async () => {
      enableAnimations()
      const { setProps } = await render(<Scene value={8} />)
      const paint = () =>
        new Promise<string>((resolve) => {
          requestAnimationFrame(() => setTimeout(() => resolve(display().textContent!)))
        })
      const painted: string[] = []
      let isWatching = true
      onTestFinished(() => {
        isWatching = false
      })
      const watch = async () => {
        while (isWatching) painted.push(await paint())
      }
      void watch()
      const seen = record(display())
      await paint()

      await setProps({ value: 1 })

      await waitFor(() => expect(painted.slice(-3)).toEqual(['1', '1', '1']))
      expect(painted).toContain('8')
      expect(seen).toContain('81')
      expect(painted).not.toContain('81')
    })

    it('swaps in an element without a box, and rolls once it has one again', async () => {
      motion('60s')
      const { setProps } = await render(<Scene value={1} />)

      await setProps({ wrapperStyle: { display: 'none' } })
      await setProps({ value: 2 })
      expect(marked(root())).toEqual(['2'])

      await setProps({ wrapperStyle: {} })
      await setProps({ value: 3 })
      expect(glyphs()).toHaveLength(2)
    })

    const textBox = (element: Element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return range.getBoundingClientRect()
    }

    it.each([
      { font: '16px/1.5 serif' },
      { font: 'italic 40px/1.4 serif' },
      { font: '200%/2 monospace' },
    ])('sits on the baseline of the text around it while it rolls, in $font', async ({ font }) => {
      motion('60s')
      addStyle('[data-slot="rolling-number-glyph"]{translate:none!important}')
      function Line({ number }: { number: number }) {
        return (
          <p data-testid="line" style={{ font }}>
            <span data-testid="around">5</span>
            <RollingNumber data-testid="root" locale="en-US" value={number} />
          </p>
        )
      }
      const { setProps } = await render(<Line number={5} />)
      const line = byTestId('line')
      const { height } = line.getBoundingClientRect()
      const expectAligned = () => {
        const around = textBox(byTestId('around'))
        for (const glyph of glyphs()) {
          const own = textBox(glyph)
          expect(own.top).toBeCloseTo(around.top, 1)
          expect(own.bottom).toBeCloseTo(around.bottom, 1)
        }
        expect(line.getBoundingClientRect().height).toBeCloseTo(height, 1)
      }
      expectAligned()

      await setProps({ number: 6 })

      expect(glyphs()).toHaveLength(2)
      expect(glyphs()[0].getBoundingClientRect().left).toBeCloseTo(
        glyphs()[1].getBoundingClientRect().left,
        1,
      )
      expectAligned()
    })

    /** The visible characters from left to right. */
    const readOrder = (element: Element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      const seen: { center: number; char: string }[] = []
      while (walker.nextNode()) {
        const node = walker.currentNode as Text
        let at = 0
        for (const char of node.data) {
          const range = document.createRange()
          range.setStart(node, at)
          range.setEnd(node, (at += char.length))
          const box = range.getBoundingClientRect()
          if (box.width > 0 && char.trim()) {
            seen.push({ center: (box.left + box.right) / 2, char })
          }
        }
      }
      return seen
        .sort((a, b) => a.center - b.center)
        .map(({ char }) => char)
        .join('')
    }

    it.each(
      (
        [
          { locale: 'en-US', number: -1234.5, options: USD },
          { locale: 'de-DE', number: 1234567.5, options: { style: 'currency', currency: 'EUR' } },
          { locale: 'ar-EG', number: 1234567.5, options: undefined },
          { locale: 'he-IL', number: -1234.5, options: { style: 'currency', currency: 'ILS' } },
        ] as const
      ).flatMap((row) => [
        { ...row, dir: 'ltr' },
        { ...row, dir: 'rtl' },
      ]),
    )(
      'draws $number in $locale in the order of the unsplit text, in a page that is $dir',
      async ({ locale, number, options, dir }) => {
        await render(
          <p dir={dir}>
            <RollingNumber data-testid="root" locale={locale} format={options} value={number} />
          </p>,
        )
        const plain = document.createElement('p')
        // A number with no right-to-left text reads as in its locale, whatever the page.
        plain.dir = display().getAttribute('dir') || dir
        const text = document.createElement('span')
        text.textContent = format(number, locale, options)
        plain.append(text)
        document.body.append(plain)
        onTestFinished(() => plain.remove())

        expect(readOrder(display()).length).toBeGreaterThan(1)
        expect(readOrder(display())).toBe(readOrder(text))
      },
    )

    it.each([{ isRolling: false }, { isRolling: true }])(
      'is selected and copied once, as the newest value (rolling: $isRolling)',
      async ({ isRolling }) => {
        motion('60s')
        function Line({ number }: { number: number }) {
          return (
            <p data-testid="line">
              {'Total '}
              <RollingNumber data-testid="root" locale="en-US" format={USD} value={number} />
              {' today'}
            </p>
          )
        }
        const { setProps } = await render(<Line number={1235} />)
        if (isRolling) {
          await setProps({ number: 1240 })
          await frames(3)
          expect(glyphs()).toHaveLength(8)
        }
        const text = isRolling ? 'Total $1,240.00 today' : 'Total $1,235.00 today'

        getSelection()!.selectAllChildren(byTestId('line'))
        expect(getSelection()!.toString()).toBe(text)
        const user = await browser()
        await user.copy()
        const area = document.createElement('textarea')
        document.body.append(area)
        onTestFinished(() => area.remove())
        area.focus()
        await user.paste()
        expect(area.value).toBe(text)
      },
    )
  })
})
