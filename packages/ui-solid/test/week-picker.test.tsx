import { flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import type { Week } from '@hamur/ui-core'
import { WeekCalendar } from '../src/week-calendar'
import { WeekPicker } from '../src/week-picker'

const TODAY = '2026-11-11'

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const cell = (date: string) =>
  document.querySelector(`[role="gridcell"][data-value="${date}"]`) as HTMLElement

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

describe('WeekPicker', () => {
  it('calls a function child of Value with the chosen week and picks a week from the popup', async () => {
    const children = vi.fn((week: Week | null) => (week ? `W${week.week}` : 'none'))
    render(() => (
      <WeekPicker.Root locale="en-US" today={TODAY}>
        <WeekPicker.Trigger data-testid="trigger">
          <WeekPicker.Value data-testid="value">{children}</WeekPicker.Value>
        </WeekPicker.Trigger>
        <WeekPicker.Portal>
          <WeekPicker.Positioner>
            <WeekPicker.Popup data-testid="popup">
              <WeekPicker.Calendar>
                <WeekCalendar.Grid>
                  {(grid) => (
                    <WeekCalendar.GridBody>
                      <For each={grid.weeks}>
                        {(entry) => (
                          <WeekCalendar.Row value={entry.week.start}>
                            <For each={entry.days}>
                              {(day) => <WeekCalendar.Cell date={day.date} />}
                            </For>
                          </WeekCalendar.Row>
                        )}
                      </For>
                    </WeekCalendar.GridBody>
                  )}
                </WeekCalendar.Grid>
              </WeekPicker.Calendar>
            </WeekPicker.Popup>
          </WeekPicker.Positioner>
        </WeekPicker.Portal>
      </WeekPicker.Root>
    ))
    flush()
    expect(byId('value')!.textContent).toBe('none')

    byId('trigger')!.click()
    await settle()
    expect(byId('popup')).toHaveAttribute('aria-label', 'Choose week')

    cell('2026-11-18').click()
    await settle()
    expect(byId('popup')).toBe(null)
    expect(byId('value')!.textContent).toBe('W47')
    expect(children).toHaveBeenLastCalledWith({
      start: '2026-11-15',
      end: '2026-11-21',
      weekYear: 2026,
      week: 47,
    })
  })
})
