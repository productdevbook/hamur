/**
 * Upstream NumberField tests the neutral run cannot execute (listed in `neutral/divergences.ts`),
 * by hand, with the same assertions.
 */
import { Component, Directive, ElementRef, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { NumberField } from '../src/number-field'
import { platform } from '@hamur/ui-utils/platform'
import { fireEvent, render, screen, waitFor } from './helpers'

@Directive()
abstract class CursorQuery {
  readonly cursor = viewChild.required<ElementRef<HTMLElement>>('cursor')
}

describe('NumberField, upstream tests translated by hand', () => {
  describe('<NumberField />', () => {
    // `fireEvent` resolves asynchronously here, so the loop awaits each key.
    it('should allow navigation keys and not prevent their default behavior', async () => {
      @Component({
        imports: [NumberField],
        template: `<div hamurNumberFieldRoot><input hamurNumberFieldInput /></div>`,
      })
      class Host {}
      await render(Host)
      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      await fireEvent.change(input, { target: { value: '123' } })

      const navigateKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter']
      for (const key of navigateKeys) {
        // `fireEvent` returns `false` when the event's default action was prevented.
        expect(await fireEvent.keyDown(input, { key })).toBe(true)
      }
    })

    it('does not prevent native caret movement for Home/End without min/max', async () => {
      @Component({
        imports: [NumberField],
        template: `<div hamurNumberFieldRoot [defaultValue]="5">
          <input hamurNumberFieldInput />
        </div>`,
      })
      class Host {}
      await render(Host)
      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()

      for (const key of ['Home', 'End']) {
        expect(await fireEvent.keyDown(input, { key })).toBe(true)
      }
      expect(input).toHaveValue('5')
    })

    it('does not swallow non-printing keys it does not handle', async () => {
      @Component({
        imports: [NumberField],
        template: `<div hamurNumberFieldRoot [defaultValue]="5">
          <input hamurNumberFieldInput />
        </div>`,
      })
      class Host {}
      await render(Host)
      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()

      for (const key of ['PageUp', 'PageDown', 'Insert', 'F5']) {
        expect(await fireEvent.keyDown(input, { key })).toBe(true)
      }
    })
  })

  describe('<NumberField.Input />', () => {
    // The React DOM warning `Received NaN for the `value` attribute` has no counterpart.
    it('does not report a change when blurring a NaN value', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      @Component({
        imports: [NumberField],
        template: `
          <div
            hamurNumberFieldRoot
            [value]="NaN"
            (valueChange)="onValueChange($event.value, $event.details)"
            (valueCommitted)="onValueCommitted($event.value, $event.details)"
          >
            <input hamurNumberFieldInput />
          </div>
        `,
      })
      class Host {
        NaN = Number.NaN
        onValueChange = onValueChange
        onValueCommitted = onValueCommitted
      }
      await render(Host)

      const input = screen.getByRole('textbox')
      input.focus()
      await fireEvent.focusOut(input)

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })
  })

  // The upstream tests call `setProps` in an unawaited `act` callback; here the value is a signal
  // and the change is flushed before the assertion.
  describe('<NumberField.Input /> with an external value change', () => {
    const controlled = (rootAttributes = '') => `
      <div hamurNumberFieldRoot [value]="value()" ${rootAttributes}
        (valueChange)="onValueChange($event.value)">
        <input hamurNumberFieldInput />
      </div>
    `

    function createHost(template: string, onValueChange: (value: number | null) => void) {
      class Host {
        value = signal<number | null>(null)
        onValueChange = onValueChange
      }
      Component({ imports: [NumberField], template })(Host)
      return Host
    }

    it('should preserve default formatting on first blur after external value change', async () => {
      const onValueChange = vi.fn()
      const { component, flush } = await render(createHost(controlled(), onValueChange))
      const input = screen.getByRole('textbox')

      component.value.set(1.23456)
      await flush()
      expect(input).toHaveValue((1.23456).toLocaleString())

      input.focus()
      input.blur()
      await flush()

      // A focus/blur with no edits must not re-parse the rounded display text and overwrite the
      // numeric value: the display is purely visual formatting.
      expect(input).toHaveValue((1.23456).toLocaleString())
      expect(onValueChange.mock.calls.length).toBe(0)
    })

    it('should allow typing after default formatting on blur', async () => {
      const onValueChange = vi.fn()
      const { component, flush, user } = await render(createHost(controlled(), onValueChange))
      const input = screen.getByRole('textbox')

      component.value.set(1.23456)
      await flush()
      expect(input).toHaveValue((1.23456).toLocaleString())

      input.focus()
      await flush()

      await user.clear(input)
      await user.keyboard('1.234567')
      expect(input).toHaveValue('1.234567')

      await fireEvent.focusOut(input)
      expect(input).toHaveValue((1.234567).toLocaleString())
    })

    it('should format to default canonical representation on blur', async () => {
      const onValueChange = vi.fn()
      const { component, flush, user } = await render(createHost(controlled(), onValueChange))
      const input = screen.getByRole('textbox')

      component.value.set(1.23456)
      await flush()
      expect(input).toHaveValue((1.23456).toLocaleString())

      input.focus()
      await flush()

      await user.clear(input)
      await user.keyboard('1.23456000')
      expect(input).toHaveValue('1.23456000')

      await fireEvent.focusOut(input)
      expect(input).toHaveValue((1.23456).toLocaleString())
    })

    it('should handle multiple blur cycles with default formatting', async () => {
      const onValueChange = vi.fn()
      const { component, flush } = await render(createHost(controlled(), onValueChange))
      const input = screen.getByRole('textbox')

      component.value.set(1.23456789)
      await flush()
      expect(input).toHaveValue((1.23456789).toLocaleString())

      input.focus()
      input.blur()
      await flush()

      expect(input).toHaveValue((1.23456789).toLocaleString())
      expect(onValueChange.mock.calls.length).toBe(0)

      input.focus()
      input.blur()
      await flush()

      // Repeated no-edit blur cycles keep the full-precision numeric value; only the display
      // stays formatted to the Intl default.
      expect(input).toHaveValue((1.23456789).toLocaleString())
      expect(onValueChange.mock.calls.length).toBe(0)
    })

    it('should handle edge case where parsed value equals current value but input differs', async () => {
      const onValueChange = vi.fn()
      const { component, flush, user } = await render(createHost(controlled(), onValueChange))
      const input = screen.getByRole('textbox')

      component.value.set(1.5)
      await flush()
      expect(input).toHaveValue((1.5).toLocaleString())

      input.focus()
      await flush()

      await user.clear(input)
      await user.keyboard('1.50')
      expect(input).toHaveValue('1.50')

      await fireEvent.focusOut(input)
      expect((input as HTMLInputElement).value).toMatch(/^1[.,]5/)
    })

    it('should round to explicit maximumFractionDigits on blur', async () => {
      const onValueChange = vi.fn()
      const { component, flush } = await render(
        createHost(controlled('[format]="{ maximumFractionDigits: 2 }"'), onValueChange),
      )
      const input = screen.getByRole('textbox')

      component.value.set(1.23456)
      await flush()
      expect(input).toHaveValue((1.23).toLocaleString())

      input.focus()
      input.blur()
      await flush()

      expect(input).toHaveValue((1.23).toLocaleString())
      expect(onValueChange.mock.calls.length).toBe(1)
      expect(onValueChange.mock.calls[0][0]).toBe(1.23)
    })

    it('should format controlled values with rounding options after external value changes', async () => {
      const format = {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        minimumIntegerDigits: 1,
        roundingMode: 'floor',
      } as const
      @Component({
        imports: [NumberField],
        template: `
          <div hamurNumberFieldRoot [value]="value()!" [format]="format">
            <input hamurNumberFieldInput />
          </div>
        `,
      })
      class Host {
        value = signal<number | null>(null)
        format = format
      }
      const { component, flush } = await render(Host)
      const input = screen.getByRole('textbox')

      component.value.set(1.2399)
      await flush()

      expect(input).toHaveValue(new Intl.NumberFormat(undefined, format).format(1.2399))
    })
  })

  describe('<NumberField.ScrubArea />', () => {
    it('clears the root scrubbing state when the scrub area unmounts mid-scrub', async () => {
      @Component({
        imports: [NumberField],
        template: `
          <div hamurNumberFieldRoot [defaultValue]="0" data-testid="root">
            <input hamurNumberFieldInput />
            @if (scrubAreaMounted()) {
              <span hamurNumberFieldScrubArea data-testid="scrub-area">
                <span hamurNumberFieldScrubAreaCursor></span>
              </span>
            }
          </div>
        `,
      })
      class Host {
        scrubAreaMounted = signal(true)
      }
      const { component, flush } = await render(Host)

      const scrubArea = screen.getByTestId('scrub-area')
      const root = screen.getByTestId('root')

      const box = scrubArea.getBoundingClientRect()
      const clientX = box.left + box.width / 2
      const clientY = box.top + box.height / 2
      scrubArea.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX, clientY }))
      scrubArea.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: clientX - 10,
          clientY,
          movementX: -10,
          movementY: 0,
        }),
      )
      await flush()

      expect(root).toHaveAttribute('data-scrubbing')

      // Unmount the scrub area before pointerup; the root must not stay stuck in the scrubbing state.
      component.scrubAreaMounted.set(false)
      await flush()

      expect(root).not.toHaveAttribute('data-scrubbing')
    })
  })

  // This component doesn't render on WebKit.
  describe.skipIf(platform.engine.webkit)('<NumberField.ScrubAreaCursor />', () => {
    const cursorTemplate = (attributes: string) => `
      <div hamurNumberFieldRoot>
        <input hamurNumberFieldInput />
        <span hamurNumberFieldScrubArea data-testid="area">
          <span hamurNumberFieldScrubAreaCursor #cursor data-testid="root" ${attributes}></span>
        </span>
      </div>
    `

    async function scrub<T>(host: new () => T) {
      const original = Element.prototype.requestPointerLock
      Element.prototype.requestPointerLock = vi.fn().mockResolvedValue(undefined)
      const result = await render(host as never)
      await result.user.pointer({ target: screen.getByTestId('area'), keys: '[MouseLeft>]' })
      await waitFor(() => expect(screen.queryByTestId('root')).not.toBe(null))
      return {
        result,
        restore() {
          Element.prototype.requestPointerLock = original
        },
      }
    }

    it('attaches the ref', async () => {
      class Host extends CursorQuery {}
      Component({ imports: [NumberField], template: cursorTemplate('') })(Host)
      const { result, restore } = await scrub(Host)
      try {
        const element = (result.component as Host).cursor().nativeElement
        expect(element).toBeInstanceOf(window.HTMLSpanElement)
        expect(element).toBe(screen.getByTestId('root'))
      } finally {
        restore()
      }
    })

    it('forwards custom props to the default element', async () => {
      class Host {}
      Component({
        imports: [NumberField],
        template: cursorTemplate('lang="fr" data-foobar="abc"'),
      })(Host)
      const { restore } = await scrub(Host)
      try {
        const root = screen.getByTestId('root')
        expect(root).toHaveAttribute('lang', 'fr')
        expect(root).toHaveAttribute('data-foobar', 'abc')
      } finally {
        restore()
      }
    })

    it('forwards the custom `style` attribute defined on the component', async () => {
      class Host {}
      Component({
        imports: [NumberField],
        template: cursorTemplate('style="color: red"'),
      })(Host)
      const { restore } = await scrub(Host)
      try {
        const root = screen.getByTestId('root')
        expect(root.style.color).toBe('red')
        // The part's own style stays next to the consumer's.
        expect(root.style.position).toBe('fixed')
        expect(root.style.pointerEvents).toBe('none')
      } finally {
        restore()
      }
    })

    it('should apply the className to the root element when passed as a string', async () => {
      class Host {}
      Component({
        imports: [NumberField],
        template: cursorTemplate('className="test-class"'),
      })(Host)
      const { restore } = await scrub(Host)
      try {
        expect(screen.getByTestId('root')).toHaveClass('test-class')
      } finally {
        restore()
      }
    })

    it('should merge the element className with the className input', async () => {
      class Host {
        className = (state: { scrubbing: boolean }) => (state.scrubbing ? 'scrubbing' : 'idle')
      }
      Component({
        imports: [NumberField],
        template: cursorTemplate('class="native" [className]="className"'),
      })(Host)
      const { restore } = await scrub(Host)
      try {
        expect(screen.getByTestId('root')).toHaveClass('native', 'scrubbing')
      } finally {
        restore()
      }
    })
  })
})
