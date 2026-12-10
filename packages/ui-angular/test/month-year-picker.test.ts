import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { MonthCalendar } from '../src/month-calendar'
import { MonthField } from '../src/month-field'
import { MonthRangeCalendar } from '../src/month-range-calendar'
import { YearCalendar } from '../src/year-calendar'
import { YearField } from '../src/year-field'
import { YearRangeCalendar } from '../src/year-range-calendar'
import { act, flush, render, screen } from './helpers'

const unhandled = (name: string) =>
  new RegExp(`^(?=[^]*${name})(?=[^]*onValueChange)(?=[^]*readOnly)`)

function warnings(warn: ReturnType<typeof vi.spyOn>, pattern: RegExp) {
  return warn.mock.calls.filter((args: unknown[]) => pattern.test(String(args[0])))
}

async function flushWarnings() {
  await new Promise((resolve) => {
    setTimeout(resolve, 10)
  })
}

const ROOTS: { name: string; imports: readonly Type<unknown>[]; root: string; value: string }[] = [
  {
    name: 'MonthCalendar',
    imports: MonthCalendar,
    root: 'hamurMonthCalendarRoot',
    value: "'2026-11'",
  },
  {
    name: 'MonthRangeCalendar',
    imports: MonthRangeCalendar,
    root: 'hamurMonthRangeCalendarRoot',
    value: "{ start: '2026-01', end: '2026-03' }",
  },
  { name: 'YearCalendar', imports: YearCalendar, root: 'hamurYearCalendarRoot', value: "'2026'" },
  {
    name: 'YearRangeCalendar',
    imports: YearRangeCalendar,
    root: 'hamurYearRangeCalendarRoot',
    value: "{ start: '2024', end: '2026' }",
  },
  { name: 'MonthField', imports: MonthField, root: 'hamurMonthFieldRoot', value: "'2026-11'" },
  { name: 'YearField', imports: YearField, root: 'hamurYearFieldRoot', value: "'2026'" },
]

function host(entry: (typeof ROOTS)[number], attributes: string) {
  class Host {
    value: unknown = null
  }
  Component({
    imports: [entry.imports],
    template: `<div ${entry.root} aria-label="Value" [value]="${entry.value}" ${attributes}></div>`,
  })(Host)
  return Host
}

describe('month and year roots', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it.each(ROOTS)('$name warns when value is bound without (valueChange)', async (entry) => {
    await render(host(entry, ''))
    await flushWarnings()

    expect(warnings(warn, unhandled(entry.name))).toHaveLength(1)
  })

  it.each(ROOTS)('$name does not warn with (valueChange) or readOnly', async (entry) => {
    await render(host(entry, '(valueChange)="value = $event.value"'))
    await render(host(entry, 'readOnly'))
    await flushWarnings()

    expect(warnings(warn, unhandled(entry.name))).toHaveLength(0)
  })

  it('validates the typed year when the segment loses focus in the same task as the keystroke', async () => {
    @Component({
      imports: [Field, YearField],
      template: `
        <div hamurFieldRoot name="year" validationMode="onBlur">
          <div hamurYearFieldRoot aria-label="Year" required data-testid="root">
            <div hamurDateFieldInput></div>
          </div>
          <div hamurFieldError data-testid="error" match="valueMissing">Required</div>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    const segment = screen.getByRole('spinbutton', { name: /year/ })
    await act(() => segment.focus())
    expect(screen.queryByTestId('error')).toBe(null)

    for (const digit of '2026') {
      domFireEvent(
        segment,
        new InputEvent('beforeinput', {
          inputType: 'insertText',
          data: digit,
          bubbles: true,
          cancelable: true,
        }),
      )
    }
    const hidden = document.querySelector<HTMLInputElement>('input[name="year"]')!
    expect(hidden.value).toBe('')
    segment.blur()
    expect(hidden.value).toBe('2026')
    await flush()

    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid')
    expect(screen.queryByTestId('error')).toBe(null)
  })
})
