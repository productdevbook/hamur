import * as React from 'react'
import { Calendar } from '@hamur/ui-react/calendar'
import { Select } from '@hamur/ui-react/select'

type Month = `${number}-${number}`
const years = Calendar.getYearOptions('en-US', '2016', '2036')

export default function CalendarMonthSelectExample() {
  const [month, setMonth] = React.useState<Month>('2026-11')
  const [year, monthNumber] = month.split('-')
  const months = Calendar.getMonthOptions('en-US', year as `${number}`)
  return (
    <div className="stack">
      <div className="calendar-selects">
        <label className="field">
          Month
          <select
            className="input"
            value={month}
            onChange={(event) => setMonth(event.target.value as Month)}
          >
            {months.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <Select.Root
          items={years}
          value={year}
          onValueChange={(next) => {
            if (next) setMonth(`${next}-${monthNumber}` as Month)
          }}
        >
          <div className="field">
            <Select.Label className="select-label">Year</Select.Label>
            <Select.Trigger className="select">
              <Select.Value className="select-value" />
              <Select.Icon className="select-icon" />
            </Select.Trigger>
          </div>
          <Select.Portal>
            <Select.Positioner className="select-positioner" sideOffset={6}>
              <Select.Popup className="select-popup">
                <Select.List className="select-list">
                  {years.map((option) => (
                    <Select.Item key={option.value} value={option.value} className="select-item">
                      <Select.ItemIndicator className="select-item-indicator">
                        ✓
                      </Select.ItemIndicator>
                      <Select.ItemText className="select-item-text">{option.label}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
      <Calendar.Root
        className="calendar"
        aria-label="Delivery date"
        locale="en-US"
        today="2026-11-07"
        visibleMonth={month}
        onVisibleMonthChange={(next) => setMonth(next)}
      >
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
                      <Calendar.Cell key={day.date} date={day.date} className="calendar-cell">
                        <Calendar.Day className="calendar-day" />
                      </Calendar.Cell>
                    ))}
                  </Calendar.GridRow>
                ))}
              </Calendar.GridBody>
            </>
          )}
        </Calendar.Grid>
      </Calendar.Root>
      <p className="muted">Month: {month}</p>
    </div>
  )
}
