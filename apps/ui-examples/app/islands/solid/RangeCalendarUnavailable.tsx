import { createSignal, For } from 'solid-js'
import { RangeCalendar } from '@hamur/ui-solid/range-calendar'
import { play } from './_play'

const booked = ['2026-11-17', '2026-11-18']

function isBlocked(date: string, anchor: string | null) {
  if (booked.includes(date)) return true
  if (anchor === null) return false
  const [from, to] = anchor < date ? [anchor, date] : [date, anchor]
  return booked.some((night) => night > from && night < to)
}

export default function RangeCalendarUnavailableExample() {
  const [stay, setStay] = createSignal<{ start: string; end: string } | null>(null)
  const label = () => {
    const range = stay()
    return range ? `${range.start} to ${range.end}` : 'none'
  }
  return (
    <div class="stack">
      <RangeCalendar.Root
        {...play('Root')}
        class="calendar"
        aria-label="Stay"
        aria-describedby="range-calendar-unavailable-rule"
        locale="en-US"
        today="2026-11-07"
        isDateUnavailable={isBlocked}
        onValueChange={(next) => setStay(next)}
      >
        <div class="calendar-header">
          <RangeCalendar.PrevButton {...play('PrevButton')} class="calendar-nav">
            ‹
          </RangeCalendar.PrevButton>
          <RangeCalendar.Heading {...play('Heading')} class="calendar-heading" />
          <RangeCalendar.NextButton {...play('NextButton')} class="calendar-nav">
            ›
          </RangeCalendar.NextButton>
        </div>
        <RangeCalendar.Grid {...play('Grid')} class="calendar-grid">
          {(grid) => (
            <>
              <RangeCalendar.GridHeader {...play('GridHeader')}>
                <RangeCalendar.GridRow {...play('GridRow')}>
                  <For each={grid.weekdays}>
                    {(weekday) => (
                      <RangeCalendar.HeaderCell
                        {...play('HeaderCell')}
                        weekday={weekday.index}
                        class="calendar-weekday"
                      />
                    )}
                  </For>
                </RangeCalendar.GridRow>
              </RangeCalendar.GridHeader>
              <RangeCalendar.GridBody {...play('GridBody')}>
                <For each={grid.weeks}>
                  {(week) => (
                    <RangeCalendar.GridRow {...play('GridRow')}>
                      <For each={week}>
                        {(day) => (
                          <RangeCalendar.Cell
                            {...play('Cell')}
                            date={day.date}
                            class="calendar-cell"
                          >
                            <RangeCalendar.Day {...play('Day')} class="calendar-day" />
                          </RangeCalendar.Cell>
                        )}
                      </For>
                    </RangeCalendar.GridRow>
                  )}
                </For>
              </RangeCalendar.GridBody>
            </>
          )}
        </RangeCalendar.Grid>
      </RangeCalendar.Root>
      <p id="range-calendar-unavailable-rule" class="muted">
        November 17 and 18 are booked. A stay cannot cross them.
      </p>
      <p class="muted">Stay: {label()}</p>
    </div>
  )
}
