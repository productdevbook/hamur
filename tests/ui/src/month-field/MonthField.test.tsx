import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as MonthFieldModule from '@base-ui/react/month-field'
import { DateField } from '@base-ui/react/date-field'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM, pasteText } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'
import {
  UnitField,
  calls,
  fieldName,
  flushWarnings,
  focusOut,
  focusSegment,
  hiddenInputs,
  seg,
  segmentTexts,
  submitted,
  warning,
} from '../neutral/calendarUnitSuite'
import { realWait, settle, useWarningClock } from '../neutral/timing'

const MonthField = (MonthFieldModule as Record<string, any>).MonthField
const ported = MonthField != null

function Months(props: { rootProps?: Record<string, any>; clear?: boolean; after?: boolean }) {
  return <UnitField ns={MonthField} {...props} />
}

const editable = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[data-type]')).map(
    (element) => element.dataset.type,
  )
const hidden = () => hiddenInputs()[0]
const after = () => screen.getByRole('button', { name: 'after' })

describe.skipIf(!ported)('<MonthField />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the month then the year segment in en-US', async () => {
      await render(<Months rootProps={{ defaultValue: '2026-11' }} />)
      expect(editable()).toEqual(['month', 'year'])
      expect(segmentTexts()).toEqual(['11', '2026'])
    })

    it('renders the year then the month segment in ja-JP', async () => {
      await render(<Months rootProps={{ locale: 'ja-JP', defaultValue: '2026-11' }} />)
      expect(editable()).toEqual(['year', 'month'])
      expect(segmentTexts()).toEqual(['2026', '11'])
    })

    it('renders each segment as a spinbutton named by its field', async () => {
      await render(<Months />)
      const spinbuttons = screen.getAllByRole('spinbutton')
      expect(spinbuttons).toEqual([seg('month'), seg('year')])
      expect(seg('month')).toHaveAttribute('aria-label', fieldName('en-US', 'month'))
      expect(seg('year')).toHaveAttribute('aria-label', fieldName('en-US', 'year'))
    })

    it('shows the placeholders mm and yyyy', async () => {
      await render(<Months />)
      expect(seg('month')).toHaveAttribute('placeholder', 'mm')
      expect(seg('year')).toHaveAttribute('placeholder', 'yyyy')
      expect(segmentTexts()).toEqual(['', ''])
    })

    it('renders the literal as an aria-hidden span', async () => {
      await render(<Months />)
      const literals = Array.from(document.querySelectorAll('[data-type="literal"]'))
      expect(literals).toHaveLength(1)
      expect(literals[0].tagName).toBe('SPAN')
      expect(literals[0]).toHaveAttribute('aria-hidden', 'true')
    })

    it('renders a hidden input type="month" with the name', async () => {
      await render(<Months rootProps={{ name: 'expiry', defaultValue: '2026-11' }} />)
      expect(hidden()).toHaveAttribute('type', 'month')
      expect(hidden()).toHaveAttribute('name', 'expiry')
      expect(hidden()).toHaveAttribute('tabindex', '-1')
      expect(hidden().value).toBe('2026-11')
    })
  })

  describe('typing', () => {
    it("types 11 and 2026 into '2026-11' with reason type", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onValueChange }} />)
      await focusSegment('month')
      await user.keyboard('11')
      expect(seg('year')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()

      await user.keyboard('2026')
      expect(calls(onValueChange)).toEqual([['2026-11', 'type']])
      expect(segmentTexts()).toEqual(['11', '2026'])
    })

    it('waits after month 1 and advances once 2 makes it 12', async () => {
      const { user } = await render(<Months />)
      await focusSegment('month')
      await user.keyboard('1')
      expect(seg('month')).toHaveFocus()

      await user.keyboard('2')
      expect(seg('month')).toHaveValue('12')
      expect(seg('year')).toHaveFocus()
    })

    it('steps the month with ArrowUp and ArrowDown, wrapping inside the segment', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months rootProps={{ defaultValue: '2026-12', onValueChange }} />,
      )
      await focusSegment('month')
      await user.keyboard('{ArrowUp}')
      await user.keyboard('{ArrowDown}')
      await focusSegment('year')
      await user.keyboard('{ArrowUp}')
      expect(calls(onValueChange)).toEqual([
        ['2026-01', 'step'],
        ['2026-12', 'step'],
        ['2027-12', 'step'],
      ])
    })

    it('reads n as November in en-US', async () => {
      const { user } = await render(<Months />)
      await focusSegment('month')
      await user.keyboard('n')
      expect(seg('month')).toHaveValue('11')
    })

    it("commits a three-digit year on blur as '0999'", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Months after rootProps={{ onValueChange }} />)
      await focusSegment('month')
      await user.keyboard('11999')
      expect(onValueChange).not.toHaveBeenCalled()

      await user.click(after())
      expect(calls(onValueChange)).toEqual([['0999-11', 'blur']])
    })

    it("commits 26 as '0026' and guesses no century", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Months after rootProps={{ onValueChange }} />)
      await focusSegment('month')
      await user.keyboard('1126')
      await user.click(after())
      expect(calls(onValueChange)).toEqual([['0026-11', 'blur']])
    })

    it('reports null with reason clear from Clear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months clear rootProps={{ defaultValue: '2026-11', onValueChange }} />,
      )
      expect(segmentTexts()).toEqual(['11', '2026'])

      await user.click(screen.getByTestId('clear'))
      expect(calls(onValueChange)).toEqual([[null, 'clear']])
      expect(segmentTexts()).toEqual(['', ''])
    })

    it('reports the parts with onIncompleteChange while the year is empty', async () => {
      const onValueChange = vi.fn()
      const onIncompleteChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onValueChange, onIncompleteChange }} />)
      await focusSegment('month')
      await user.keyboard('11')
      expect(onIncompleteChange).toHaveBeenCalledTimes(1)
      expect(onIncompleteChange.mock.calls[0][0]).toMatchObject({ month: 11, year: null })
      expect(screen.getByRole('group')).toHaveAttribute('data-incomplete')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('paste', () => {
    it('fills both segments from 11/2026 with reason paste', async () => {
      const onValueChange = vi.fn()
      await render(<Months rootProps={{ onValueChange }} />)
      await focusSegment('month')
      await pasteText(seg('month'), '11/2026')
      expect(segmentTexts()).toEqual(['11', '2026'])
      expect(calls(onValueChange)).toEqual([['2026-11', 'paste']])
    })

    it('fills both segments from 2026-11 pasted into the year', async () => {
      const onValueChange = vi.fn()
      await render(<Months rootProps={{ onValueChange }} />)
      await focusSegment('year')
      await pasteText(seg('year'), '2026-11')
      expect(segmentTexts()).toEqual(['11', '2026'])
      expect(calls(onValueChange)).toEqual([['2026-11', 'paste']])
    })

    it('reads Nov 2026 as a month name with a year', async () => {
      const onValueChange = vi.fn()
      await render(<Months rootProps={{ onValueChange }} />)
      await focusSegment('month')
      await pasteText(seg('month'), 'Nov 2026')
      expect(calls(onValueChange)).toEqual([['2026-11', 'paste']])
    })

    it('rejects abc whole', async () => {
      const onValueChange = vi.fn()
      await render(<Months rootProps={{ onValueChange, defaultValue: '2026-10' }} />)
      await focusSegment('month')
      await pasteText(seg('month'), 'abc')
      expect(segmentTexts()).toEqual(['10', '2026'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('values', () => {
    it('follows a controlled value', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Months rootProps={{ value: '2026-10', onValueChange }} />,
      )
      await focusSegment('month')
      await user.keyboard('{ArrowUp}')
      expect(calls(onValueChange)).toEqual([['2026-11', 'step']])
      expect(seg('month')).toHaveValue('10')

      await setProps({ rootProps: { value: '2026-11', onValueChange } })
      expect(seg('month')).toHaveValue('11')
    })

    it('marks a value outside min and max invalid without blocking it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months
          rootProps={{ min: '2026-11', max: '2026-12', defaultValue: '2026-11', onValueChange }}
        />,
      )
      expect(seg('month')).not.toHaveAttribute('aria-invalid')

      await focusSegment('month')
      await user.keyboard('{ArrowDown}')
      expect(calls(onValueChange)).toEqual([['2026-10', 'step']])
      expect(seg('month')).toHaveAttribute('aria-invalid', 'true')
      expect(hidden().validity.rangeUnderflow).toBe(true)

      await focusSegment('year')
      await user.keyboard('{ArrowUp}{ArrowUp}')
      expect(onValueChange.mock.calls.at(-1)![0]).toBe('2028-10')
      expect(seg('year')).toHaveAttribute('aria-invalid', 'true')
      expect(hidden().validity.rangeOverflow).toBe(true)
    })

    it('marks a month isMonthUnavailable rejects invalid', async () => {
      const { user } = await render(
        <Months
          rootProps={{
            defaultValue: '2026-11',
            isMonthUnavailable: (month: string) => month === '2026-12',
          }}
        />,
      )
      expect(seg('month')).not.toHaveAttribute('aria-invalid')

      await focusSegment('month')
      await user.keyboard('{ArrowUp}')
      expect(seg('month')).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByRole('group')).toHaveAttribute('data-invalid')
    })

    it('warns for a full date and reads it as empty', async () => {
      await expect(async () => {
        await render(<Months rootProps={{ name: 'expiry', defaultValue: '2026-11-07' }} />)
        await realWait(50)
      }).toWarnDev(warning('MonthField', 'value', '2026-11-07'))
      expect(segmentTexts()).toEqual(['', ''])
      expect(hidden().value).toBe('')
    })
  })

  describe('autocomplete', () => {
    it('writes bday-month and bday-year with autoComplete="bday"', async () => {
      await render(<Months rootProps={{ autoComplete: 'bday' }} />)
      expect(seg('month')).toHaveAttribute('autocomplete', 'bday-month')
      expect(seg('year')).toHaveAttribute('autocomplete', 'bday-year')
    })

    it('writes cc-exp-month and cc-exp-year with autoComplete="cc-exp"', async () => {
      await render(<Months rootProps={{ autoComplete: 'cc-exp' }} />)
      expect(seg('month')).toHaveAttribute('autocomplete', 'cc-exp-month')
      expect(seg('year')).toHaveAttribute('autocomplete', 'cc-exp-year')
    })

    it('writes off when autoComplete changes to off', async () => {
      const { setProps } = await render(<Months rootProps={{ autoComplete: 'cc-exp' }} />)
      expect(seg('month')).toHaveAttribute('autocomplete', 'cc-exp-month')

      await setProps({ rootProps: { autoComplete: 'off' } })
      expect(seg('month')).toHaveAttribute('autocomplete', 'off')
      expect(seg('year')).toHaveAttribute('autocomplete', 'off')
    })

    it('warns for autoComplete="cc-exp" on a DateField and writes off', async () => {
      await expect(async () => {
        await render(
          <DateField.Root aria-label="Expiry" locale="en-US" autoComplete="cc-exp">
            <DateField.Input />
          </DateField.Root>,
        )
        await realWait(50)
      }).toWarnDev(warning('DateField', 'cc-exp'))
      expect(seg('month')).toHaveAttribute('autocomplete', 'off')
      expect(seg('year')).toHaveAttribute('autocomplete', 'off')
    })
  })

  describe('forms', () => {
    it("submits '2026-11' under the name and never the segments", async () => {
      const { user } = await render(
        <form data-testid="form">
          <Months rootProps={{ name: 'expiry' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(submitted(form)).toEqual([['expiry', '']])

      await focusSegment('month')
      await user.keyboard('112026')
      expect(submitted(form)).toEqual([['expiry', '2026-11']])
    })

    it('fails valueMissing while required and empty', async () => {
      const { user } = await render(<Months rootProps={{ name: 'expiry', required: true }} />)
      expect(hidden()).toBeRequired()
      expect(hidden().validity.valueMissing).toBe(true)

      await focusSegment('month')
      await user.keyboard('112026')
      expect(hidden().validity.valueMissing).toBe(false)
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Months rootProps={{ name: 'expiry', defaultValue: '2026-11' }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await focusSegment('month')
      await user.keyboard('{ArrowUp}')
      expect(submitted(form)).toEqual([['expiry', '2026-12']])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([['expiry', '2026-11']])
      expect(segmentTexts()).toEqual(['11', '2026'])
    })

    it("gives '2026-11' to Field's validate on blur", async () => {
      const validate = vi.fn((value: unknown) => (value === '2026-11' ? 'Expired' : null))
      const { user } = await render(
        <Field.Root data-testid="field" validate={validate} validationMode="onBlur">
          <Field.Label>Expiry</Field.Label>
          <MonthField.Root locale="en-US">
            <MonthField.Input />
          </MonthField.Root>
          <Field.Error data-testid="error" />
          <button type="button">after</button>
        </Field.Root>,
      )
      await focusSegment('month')
      await user.keyboard('112026')
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')

      await user.click(after())
      expect((validate.mock.calls.at(-1) as unknown[])[0]).toBe('2026-11')
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Expired')
    })
  })

  describe('server', () => {
    it('renders the segments and the hidden input with a value', async () => {
      const { container } = await renderToString(
        <Months rootProps={{ name: 'expiry', defaultValue: '2026-11' }} />,
      )
      const inputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[data-type]'))
      expect(inputs.map((element) => (element as HTMLInputElement).value)).toEqual(['11', '2026'])
      const input = container.querySelector<HTMLInputElement>('input[name="expiry"]')!
      expect(input).toHaveAttribute('type', 'month')
      expect(input.value).toBe('2026-11')
    })

    it('hydrates with no mismatch and steps the month afterwards', async () => {
      const onValueChange = vi.fn()
      const { hydrate } = await renderToString(
        <Months rootProps={{ defaultValue: '2026-11', onValueChange }} />,
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
          await settle()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await focusSegment('month')
      fireEvent.keyDown(seg('month'), { key: 'ArrowUp' })
      expect(calls(onValueChange)).toEqual([['2026-12', 'step']])
      await focusOut()
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it('warns for a full-date value', async () => {
      await expect(async () => {
        await render(<Months rootProps={{ value: '2026-11-07', onValueChange: () => {} }} />)
        await flushWarnings()
      }).toWarnDev(warning('MonthField', 'value', '2026-11-07'))
    })

    it('warns for value without onValueChange', async () => {
      await expect(async () => {
        await render(<Months rootProps={{ value: '2026-11' }} />)
        await flushWarnings()
      }).toWarnDev(warning('MonthField', 'onValueChange'))
    })
  })
})
