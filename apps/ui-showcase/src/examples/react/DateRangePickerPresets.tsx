import * as React from 'react'
import type { DateString } from '@hamur/ui-core'
import { Calendar } from '@hamur/ui-react/calendar'
import { DateRangePicker } from '@hamur/ui-react/date-range-picker'
import { Field } from '@hamur/ui-react/field'

// Presets are functions of `today`, which the picker passes in: no clock read in render.
const parse = (date: DateString) => new Date(`${date}T00:00:00Z`)
const iso = (date: Date) => date.toISOString().slice(0, 10) as DateString
const nextSevenDays = (today: DateString) => {
  const end = parse(today)
  end.setUTCDate(end.getUTCDate() + 6)
  return { start: today, end: iso(end) }
}
const thisMonth = (today: DateString) => {
  const date = parse(today)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  return {
    start: iso(new Date(Date.UTC(year, month, 1))),
    end: iso(new Date(Date.UTC(year, month + 1, 0))),
  }
}

export default function DateRangePickerPresetsExample() {
  const [period, setPeriod] = React.useState<{ start: string; end: string } | null>(null)
  return (
    <div className="stack">
      <Field.Root className="field">
        <Field.Label>Report period</Field.Label>
        <DateRangePicker.Root locale="en-US" today="2026-11-07" onValueChange={setPeriod}>
          <DateRangePicker.Control className="date-field date-picker-control">
            <DateRangePicker.Input
              type="start"
              className="date-field-input date-range-picker-input"
            />
            <DateRangePicker.Separator className="date-range-picker-separator">
              –
            </DateRangePicker.Separator>
            <DateRangePicker.Input
              type="end"
              className="date-field-input date-range-picker-input"
            />
            <DateRangePicker.Trigger className="date-picker-trigger">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </DateRangePicker.Trigger>
          </DateRangePicker.Control>
          <DateRangePicker.Portal>
            <DateRangePicker.Positioner sideOffset={8}>
              <DateRangePicker.Popup className="popover date-picker-popup date-picker-with-presets">
                <div role="group" aria-label="Presets" className="date-picker-presets">
                  <DateRangePicker.Preset className="date-picker-preset" value={nextSevenDays}>
                    Next 7 days
                  </DateRangePicker.Preset>
                  <DateRangePicker.Preset className="date-picker-preset" value={thisMonth}>
                    This month
                  </DateRangePicker.Preset>
                </div>
                <DateRangePicker.Calendar className="calendar">
                  <div className="calendar-header">
                    <Calendar.PrevButton className="calendar-nav">‹</Calendar.PrevButton>
                    <Calendar.Heading className="calendar-heading" />
                    <Calendar.NextButton className="calendar-nav">›</Calendar.NextButton>
                  </div>
                  <Calendar.Grid className="calendar-grid">
                    {(grid) => (
                      <>
                        <Calendar.GridHeader>
                          <Calendar.GridRow>
                            {grid.weekdays.map((weekday) => (
                              <Calendar.HeaderCell
                                key={weekday.index}
                                weekday={weekday.index}
                                className="calendar-weekday"
                              />
                            ))}
                          </Calendar.GridRow>
                        </Calendar.GridHeader>
                        <Calendar.GridBody>
                          {grid.weeks.map((week, index) => (
                            <Calendar.GridRow key={index}>
                              {week.map((day) => (
                                <Calendar.Cell
                                  key={day.date}
                                  date={day.date}
                                  className="calendar-cell"
                                >
                                  <Calendar.Day className="calendar-day" />
                                </Calendar.Cell>
                              ))}
                            </Calendar.GridRow>
                          ))}
                        </Calendar.GridBody>
                      </>
                    )}
                  </Calendar.Grid>
                </DateRangePicker.Calendar>
              </DateRangePicker.Popup>
            </DateRangePicker.Positioner>
          </DateRangePicker.Portal>
        </DateRangePicker.Root>
      </Field.Root>
      <p className="muted">Period: {period ? `${period.start} to ${period.end}` : 'none'}</p>
    </div>
  )
}
