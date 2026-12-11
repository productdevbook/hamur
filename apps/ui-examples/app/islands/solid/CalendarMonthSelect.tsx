import { createSignal, For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'
import { Select } from '@hamur/ui-solid/select'

type Month = `${number}-${number}`
const years = Calendar.getYearOptions('en-US', '2016', '2036')

export default function CalendarMonthSelectExample() {
  const [month, setMonth] = createSignal<Month>('2026-11')
  const year = () => month().split('-')[0] as `${number}`
  const monthNumber = () => month().split('-')[1]
  const months = () => Calendar.getMonthOptions('en-US', year())
  return (
    <div class="stack">
      <div class="calendar-selects">
        <label class="field">
          Month
          <select
            class="input"
            value={month()}
            onChange={(event) => setMonth(event.currentTarget.value as Month)}
          >
            <For each={months()}>
              {(option) => (
                <option
                  value={option.value}
                  disabled={option.disabled}
                  selected={option.value === month()}
                >
                  {option.label}
                </option>
              )}
            </For>
          </select>
        </label>
        <Select.Root
          items={years}
          value={year()}
          onValueChange={(next) => {
            if (next) setMonth(`${next}-${monthNumber()}` as Month)
          }}
        >
          <div class="field">
            <Select.Label class="select-label">Year</Select.Label>
            <Select.Trigger class="select">
              <Select.Value class="select-value" />
              <Select.Icon class="select-icon" />
            </Select.Trigger>
          </div>
          <Select.Portal>
            <Select.Positioner class="select-positioner" sideOffset={6}>
              <Select.Popup class="select-popup">
                <Select.List class="select-list">
                  <For each={years}>
                    {(option) => (
                      <Select.Item value={option.value} class="select-item">
                        <Select.ItemIndicator class="select-item-indicator">✓</Select.ItemIndicator>
                        <Select.ItemText class="select-item-text">{option.label}</Select.ItemText>
                      </Select.Item>
                    )}
                  </For>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
      <Calendar.Root
        class="calendar"
        aria-label="Delivery date"
        locale="en-US"
        today="2026-11-07"
        visibleMonth={month()}
        onVisibleMonthChange={(next) => setMonth(next)}
      >
        <div class="calendar-header">
          <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
          <Calendar.Heading class="calendar-heading" />
          <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
        </div>
        <Calendar.Grid class="calendar-grid">
          {(grid) => (
            <>
              <Calendar.GridHeader>
                <Calendar.GridRow>
                  <For each={grid.weekdays}>
                    {(weekday) => (
                      <Calendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
                    )}
                  </For>
                </Calendar.GridRow>
              </Calendar.GridHeader>
              <Calendar.GridBody>
                <For each={grid.weeks}>
                  {(week) => (
                    <Calendar.GridRow>
                      <For each={week}>
                        {(day) => (
                          <Calendar.Cell date={day.date} class="calendar-cell">
                            <Calendar.Day class="calendar-day" />
                          </Calendar.Cell>
                        )}
                      </For>
                    </Calendar.GridRow>
                  )}
                </For>
              </Calendar.GridBody>
            </>
          )}
        </Calendar.Grid>
      </Calendar.Root>
      <p class="muted">Month: {month()}</p>
    </div>
  )
}
