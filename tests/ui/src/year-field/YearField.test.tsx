import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as YearFieldModule from '@base-ui/react/year-field'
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
  yearText,
} from '../neutral/calendarUnitSuite'
import { settle, useWarningClock } from '../neutral/timing'

const YearField = (YearFieldModule as Record<string, any>).YearField
const ported = YearField != null

function Years(props: { rootProps?: Record<string, any>; clear?: boolean; after?: boolean }) {
  return <UnitField ns={YearField} {...props} />
}

const hidden = () => hiddenInputs()[0]
const after = () => screen.getByRole('button', { name: 'after' })

describe.skipIf(!ported)('<YearField />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders one spinbutton named by the year field', async () => {
      await render(<Years />)
      const spinbuttons = screen.getAllByRole('spinbutton')
      expect(spinbuttons).toEqual([seg('year')])
      expect(seg('year')).toHaveAttribute('aria-label', fieldName('en-US', 'year'))
      expect(document.querySelectorAll('[data-type="literal"]')).toHaveLength(0)
    })

    it('shows the placeholder yyyy', async () => {
      await render(<Years />)
      expect(seg('year')).toHaveAttribute('placeholder', 'yyyy')
      expect(segmentTexts()).toEqual([''])
    })

    it('renders a hidden input type="number" with step="1"', async () => {
      await render(<Years rootProps={{ name: 'graduation', defaultValue: '2026' }} />)
      expect(hidden()).toHaveAttribute('type', 'number')
      expect(hidden()).toHaveAttribute('step', '1')
      expect(hidden()).toHaveAttribute('name', 'graduation')
      expect(hidden().value).toBe('2026')
    })

    it('shows Arabic-Indic digits in ar-EG', async () => {
      await render(<Years rootProps={{ locale: 'ar-EG', defaultValue: '2026' }} />)
      expect(seg('year')).toHaveValue(yearText('ar-EG', '2026'))
      expect(yearText('ar-EG', '2026')).not.toBe('2026')
    })
  })

  describe('typing', () => {
    it("types 2026 into '2026' with reason type", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Years rootProps={{ onValueChange }} />)
      await focusSegment('year')
      await user.keyboard('202')
      expect(onValueChange).not.toHaveBeenCalled()

      await user.keyboard('6')
      expect(calls(onValueChange)).toEqual([['2026', 'type']])
    })

    it('steps the year with ArrowUp and ArrowDown', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Years rootProps={{ defaultValue: '2026', onValueChange }} />)
      await focusSegment('year')
      await user.keyboard('{ArrowUp}{ArrowDown}')
      expect(calls(onValueChange)).toEqual([
        ['2027', 'step'],
        ['2026', 'step'],
      ])
    })

    it("commits 999 on blur as '0999'", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Years after rootProps={{ onValueChange }} />)
      await focusSegment('year')
      await user.keyboard('999')
      expect(onValueChange).not.toHaveBeenCalled()

      await user.click(after())
      expect(calls(onValueChange)).toEqual([['0999', 'blur']])
    })

    it("commits 26 on blur as '0026' and guesses no century", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Years after rootProps={{ onValueChange }} />)
      await focusSegment('year')
      await user.keyboard('26')
      await user.click(after())
      expect(calls(onValueChange)).toEqual([['0026', 'blur']])
    })

    it('marks a year after max invalid', async () => {
      const { user } = await render(<Years rootProps={{ max: '2026', defaultValue: '2026' }} />)
      expect(seg('year')).not.toHaveAttribute('aria-invalid')

      await focusSegment('year')
      await user.keyboard('{ArrowUp}')
      expect(seg('year')).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByRole('group')).toHaveAttribute('data-invalid')
    })

    it('reports null with reason clear from Clear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Years clear rootProps={{ defaultValue: '2026', onValueChange }} />,
      )
      expect(segmentTexts()).toEqual(['2026'])

      await user.click(screen.getByTestId('clear'))
      expect(calls(onValueChange)).toEqual([[null, 'clear']])
      expect(segmentTexts()).toEqual([''])
    })
  })

  describe('paste', () => {
    it('fills the segment from 2026 with reason paste', async () => {
      const onValueChange = vi.fn()
      await render(<Years rootProps={{ onValueChange }} />)
      await focusSegment('year')
      await pasteText(seg('year'), '2026')
      expect(segmentTexts()).toEqual(['2026'])
      expect(calls(onValueChange)).toEqual([['2026', 'paste']])
    })

    it('rejects x whole', async () => {
      const onValueChange = vi.fn()
      await render(<Years rootProps={{ onValueChange, defaultValue: '2026' }} />)
      await focusSegment('year')
      await pasteText(seg('year'), 'x')
      expect(segmentTexts()).toEqual(['2026'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('autocomplete', () => {
    it('writes bday-year with autoComplete="bday"', async () => {
      await render(<Years rootProps={{ autoComplete: 'bday' }} />)
      expect(seg('year')).toHaveAttribute('autocomplete', 'bday-year')
    })

    it('writes cc-exp-year with autoComplete="cc-exp"', async () => {
      await render(<Years rootProps={{ autoComplete: 'cc-exp' }} />)
      expect(seg('year')).toHaveAttribute('autocomplete', 'cc-exp-year')
    })
  })

  describe('forms', () => {
    it("submits '2026' under the name", async () => {
      const { user } = await render(
        <form data-testid="form">
          <Years rootProps={{ name: 'graduation' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(submitted(form)).toEqual([['graduation', '']])

      await focusSegment('year')
      await user.keyboard('2026')
      expect(submitted(form)).toEqual([['graduation', '2026']])
    })

    it('fails valueMissing while required and empty', async () => {
      const { user } = await render(<Years rootProps={{ name: 'graduation', required: true }} />)
      expect(hidden()).toBeRequired()
      expect(hidden().validity.valueMissing).toBe(true)

      await focusSegment('year')
      await user.keyboard('2026')
      expect(hidden().validity.valueMissing).toBe(false)
    })

    it('fails the native rangeOverflow after max', async () => {
      const { user } = await render(
        <Years rootProps={{ name: 'graduation', max: '2026', defaultValue: '2026' }} />,
      )
      expect(hidden()).toHaveAttribute('max', '2026')
      expect(hidden().validity.rangeOverflow).toBe(false)

      await focusSegment('year')
      await user.keyboard('{ArrowUp}')
      expect(hidden().validity.rangeOverflow).toBe(true)
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Years rootProps={{ name: 'graduation', defaultValue: '2026' }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await focusSegment('year')
      await user.keyboard('{ArrowUp}')
      expect(submitted(form)).toEqual([['graduation', '2027']])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([['graduation', '2026']])
      expect(segmentTexts()).toEqual(['2026'])
    })
  })

  describe('server', () => {
    it('renders the segment and the hidden input with a value', async () => {
      const { container } = await renderToString(
        <Years rootProps={{ name: 'graduation', defaultValue: '2026' }} />,
      )
      const segment = container.querySelector<HTMLInputElement>('input[data-type="year"]')!
      expect(segment.value).toBe('2026')
      const input = container.querySelector<HTMLInputElement>('input[name="graduation"]')!
      expect(input).toHaveAttribute('type', 'number')
      expect(input.value).toBe('2026')
    })

    it('hydrates with no mismatch and steps the year afterwards', async () => {
      const onValueChange = vi.fn()
      const { hydrate } = await renderToString(
        <Years rootProps={{ defaultValue: '2026', onValueChange }} />,
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
          await settle()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await focusSegment('year')
      fireEvent.keyDown(seg('year'), { key: 'ArrowUp' })
      expect(calls(onValueChange)).toEqual([['2027', 'step']])
      await focusOut()
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it("warns for '26' and reads it as empty", async () => {
      await expect(async () => {
        await render(<Years rootProps={{ defaultValue: '26' }} />)
        await flushWarnings()
      }).toWarnDev(warning('YearField', 'value', '26'))
      expect(segmentTexts()).toEqual([''])
    })

    it('warns for value without onValueChange', async () => {
      await expect(async () => {
        await render(<Years rootProps={{ value: '2026' }} />)
        await flushWarnings()
      }).toWarnDev(warning('YearField', 'onValueChange'))
    })
  })
})
