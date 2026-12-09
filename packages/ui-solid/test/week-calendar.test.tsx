import { flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { WeekCalendar } from '../src/week-calendar'

const TODAY = '2026-11-11'

function Month() {
  return (
    <>
      <WeekCalendar.Heading data-testid="heading" />
      <WeekCalendar.NextButton data-testid="next" />
      <WeekCalendar.Grid>
        {(grid) => (
          <WeekCalendar.GridBody>
            <For each={grid.weeks}>
              {(entry) => (
                <WeekCalendar.Row value={entry.week.start}>
                  <WeekCalendar.WeekNumber />
                  <For each={entry.days}>
                    {(day) => (
                      <WeekCalendar.Cell date={day.date}>
                        <WeekCalendar.Day />
                      </WeekCalendar.Cell>
                    )}
                  </For>
                </WeekCalendar.Row>
              )}
            </For>
          </WeekCalendar.GridBody>
        )}
      </WeekCalendar.Grid>
    </>
  )
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const rowStarts = () =>
  Array.from(document.querySelectorAll('tbody tr')).map((row) => row.getAttribute('data-value'))
const cell = (date: string) =>
  document.querySelector(`[role="gridcell"][data-value="${date}"]`) as HTMLElement

describe('WeekCalendar', () => {
  it('renders the weeks of a Grid function child and follows the visible month', () => {
    render(() => (
      <WeekCalendar.Root aria-label="Week" locale="en-US" today={TODAY}>
        <Month />
      </WeekCalendar.Root>
    ))
    flush()
    expect(rowStarts()).toEqual([
      '2026-11-01',
      '2026-11-08',
      '2026-11-15',
      '2026-11-22',
      '2026-11-29',
    ])

    byId('next').click()
    flush()
    expect(byId('heading').textContent).toBe('December 2026')
    expect(rowStarts()[0]).toBe('2026-11-29')
  })

  it("chooses a clicked cell's week and reports its first day and the week", () => {
    const onValueChange = vi.fn()
    render(() => (
      <WeekCalendar.Root
        aria-label="Week"
        locale="en-US"
        today={TODAY}
        onValueChange={onValueChange}
      >
        <Month />
      </WeekCalendar.Root>
    ))
    flush()

    cell('2026-11-18').click()
    flush()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
    expect(onValueChange.mock.calls[0][1].week).toEqual({
      start: '2026-11-15',
      end: '2026-11-21',
      weekYear: 2026,
      week: 47,
    })
    expect(cell('2026-11-18').closest('tr')).toHaveAttribute('aria-selected', 'true')
  })

  it('renders GridHeader, GridBody and GridRow outside a Root as plain elements', () => {
    render(() => (
      <table>
        <WeekCalendar.GridHeader data-testid="head" class="head">
          <WeekCalendar.GridRow data-testid="row" />
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody data-testid="body" title="weeks" />
      </table>
    ))
    expect(byId('head').tagName).toBe('THEAD')
    expect(byId('head').className).toBe('head')
    expect(byId('row').tagName).toBe('TR')
    expect(byId('body').getAttribute('title')).toBe('weeks')
  })
})
