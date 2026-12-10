import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as YearRangeCalendarModule from '@base-ui/react/year-range-calendar'
import { createRenderer } from '#test-utils'
import { waitFor } from '@mui/internal-test-utils'
import {
  UnitCalendar,
  cell,
  describeRangeCalendarUnit,
  focusCell,
  heading,
  nextButton,
  prevButton,
  withAttribute,
  yearPageName,
  spaced,
} from '../neutral/calendarUnitSuite'
import type { UnitCalendarProps } from '../neutral/calendarUnitSuite'

const YearRangeCalendar = (YearRangeCalendarModule as Record<string, any>).YearRangeCalendar
const ported = YearRangeCalendar != null

function Years(props: Omit<UnitCalendarProps, 'ns' | 'unit'>) {
  return <UnitCalendar ns={YearRangeCalendar} unit="year" {...props} />
}

describe.skipIf(!ported)('<YearRangeCalendar />', () => {
  const { render } = createRenderer()

  describeRangeCalendarUnit({
    name: 'YearRangeCalendar',
    unit: 'year',
    ns: YearRangeCalendar,
    sample: { start: '2023', afterStart: '2024', middle: '2025', end: '2029' },
    unavailableProp: 'isYearUnavailable',
    rangeStartLabel: 'From {year}, choose the end year',
    inputType: 'number',
    fieldValue: '2023/2029',
    badRange: { start: '2023', end: '29' },
  })

  describe('across pages', () => {
    it('keeps the anchor through Prev and Next', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Years rootProps={{ onValueChange }} />)

      await user.click(cell('2023'))
      await user.click(nextButton())
      expect(heading()).toBe(spaced(yearPageName('en-US', '2032', '2043')))
      await user.click(prevButton())
      expect(cell('2023')).toHaveAttribute('data-preview-start')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(cell('2029'))
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([
        { start: '2023', end: '2029' },
      ])
    })

    it('moves the preview with a key that leaves the page', async () => {
      const { user } = await render(<Years />)

      await focusCell('2023')
      await user.keyboard('{Enter}{PageDown}')
      expect(heading()).toBe(spaced(yearPageName('en-US', '2032', '2043')))
      await waitFor(() => expect(cell('2035')).toHaveFocus())
      expect(withAttribute('data-preview-end')).toEqual(['2035'])
      expect(withAttribute('data-preview')).toEqual(['2032', '2033', '2034', '2035'])
    })
  })
})
