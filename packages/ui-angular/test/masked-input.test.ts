import { Component } from '@angular/core'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { MaskedInput } from '../src/masked-input'
import { act, flush, render, screen } from './helpers'

const UNHANDLED_VALUE = /^(?=[^]*MaskedInput\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/

function warnings(warn: ReturnType<typeof vi.spyOn>, pattern: RegExp) {
  return warn.mock.calls.filter((args: unknown[]) => pattern.test(String(args[0])))
}

async function flushWarnings() {
  await new Promise((resolve) => {
    setTimeout(resolve, 10)
  })
}

describe('MaskedInput smoke', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('draws the Guide from typed() and remaining(), and plain content replaces the two spans', async () => {
    @Component({
      imports: [MaskedInput],
      template: `
        <div hamurMaskedInputRoot mask="(999) 999-9999" defaultValue="555">
          <input hamurMaskedInputInput />
          <span hamurMaskedInputGuide #guide="hamurMaskedInputGuide" data-testid="guide"
            >{{ guide.typed() }}|{{ guide.remaining() }}</span
          >
        </div>
        <div hamurMaskedInputRoot mask="(999) 999-9999">
          <input hamurMaskedInputInput />
          <span hamurMaskedInputGuide data-testid="guide-children">Format</span>
        </div>
      `,
    })
    class Host {}
    await render(Host)

    expect(screen.getByTestId('guide').textContent).toBe('(555|) ___-____')
    expect(screen.getByTestId('guide').querySelector('[data-typed]')).toBe(null)
    expect(screen.getByTestId('guide-children').textContent).toBe('Format')
    expect(screen.getByTestId('guide-children').querySelector('[data-typed]')).toBe(null)
  })

  it('warns when value is bound without (valueChange) and not readOnly', async () => {
    @Component({
      imports: [MaskedInput],
      template: `
        <div hamurMaskedInputRoot mask="(999) 999-9999" [value]="value">
          <input hamurMaskedInputInput data-testid="input" />
        </div>
      `,
    })
    class Host {
      value = '555'
    }
    await render(Host)
    await flushWarnings()

    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('(555')
    expect(warnings(warn, UNHANDLED_VALUE)).toHaveLength(1)
  })

  it.each([
    { name: 'with (valueChange)', attributes: '(valueChange)="value = $event.value"' },
    { name: 'readOnly', attributes: 'readOnly' },
  ])('does not warn when value is bound $name', async ({ attributes }) => {
    class Host {
      value = '555'
    }
    Component({
      imports: [MaskedInput],
      template: `
        <div hamurMaskedInputRoot mask="(999) 999-9999" [value]="value" ${attributes}>
          <input hamurMaskedInputInput data-testid="input" />
        </div>
      `,
    })(Host)
    await render(Host)
    await flushWarnings()

    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('(555')
    expect(warnings(warn, UNHANDLED_VALUE)).toHaveLength(0)
  })

  it('validates the typed value when the Input loses focus in the same task as the keystroke', async () => {
    @Component({
      imports: [Field, MaskedInput],
      template: `
        <div hamurFieldRoot name="code" validationMode="onBlur">
          <div hamurMaskedInputRoot mask="999">
            <input hamurMaskedInputInput data-testid="input" />
          </div>
          <div hamurFieldError data-testid="error" match="patternMismatch">Incomplete</div>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    await act(() => input.focus())
    expect(input).not.toHaveAttribute('aria-invalid')

    domFireEvent(
      input,
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: '5',
        bubbles: true,
        cancelable: true,
      }),
    )
    input.blur()
    await flush()

    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('error').textContent).toBe('Incomplete')
  })
})
