import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as MonthRangeCalendarModule from '@base-ui/react/month-range-calendar'
import { createRenderer } from '#test-utils'
import {
  UnitCalendar,
  cell,
  describeRangeCalendarUnit,
  heading,
  monthName,
  rootElement,
  status,
  viewTrigger,
  withAttribute,
  yearName,
} from '../neutral/calendarUnitSuite'
import type { UnitCalendarProps } from '../neutral/calendarUnitSuite'

const MonthRangeCalendar = (MonthRangeCalendarModule as Record<string, any>).MonthRangeCalendar
const ported = MonthRangeCalendar != null

function Months(props: Omit<UnitCalendarProps, 'ns' | 'unit'>) {
  return <UnitCalendar ns={MonthRangeCalendar} unit="month" {...props} />
}

const anchorStatus = (month: string) => `From ${monthName('en-US', month)}, choose the end month`

describe.skipIf(!ported)('<MonthRangeCalendar />', () => {
  const { render } = createRenderer()

  describeRangeCalendarUnit({
    name: 'MonthRangeCalendar',
    unit: 'month',
    ns: MonthRangeCalendar,
    sample: { start: '2026-03', afterStart: '2026-04', middle: '2026-05', end: '2026-09' },
    unavailableProp: 'isMonthUnavailable',
    rangeStartLabel: 'From {month}, choose the end month',
    inputType: 'month',
    fieldValue: '2026-03/2026-09',
    badRange: { start: '2026-03', end: '2026-09-01' },
  })

  describe('across views', () => {
    it('keeps the anchor through the year view and back and commits nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onValueChange }} />)

      await user.click(cell('2026-03'))
      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'year')
      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(cell('2026-03')).toHaveAttribute('data-preview-start')
      expect(status()).toBe(anchorStatus('2026-03'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('clears the preview in the year view', async () => {
      const { user } = await render(<Months />)

      await user.click(cell('2026-03'))
      await user.hover(cell('2026-09'))
      expect(withAttribute('data-preview')).toContain('2026-05')
      await user.click(viewTrigger())
      expect(withAttribute('data-preview')).toEqual([])
      expect(withAttribute('data-preview-end')).toEqual([])
    })

    it('commits nothing with a year press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onValueChange }} />)

      await user.click(cell('2026-03'))
      await user.click(viewTrigger())
      await user.click(cell('2027'))
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(heading()).toBe(yearName('en-US', '2027'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(status()).toBe(anchorStatus('2026-03'))
    })

    it('commits with the second press after returning from the year view', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onValueChange }} />)

      await user.click(cell('2026-03'))
      await user.click(viewTrigger())
      await user.click(cell('2027'))
      await user.click(cell('2027-02'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-03', end: '2027-02' })
      expect(status()).toBe(
        `${monthName('en-US', '2026-03')} to ${monthName('en-US', '2027-02')} selected`,
      )
    })
  })
})
