import * as React from 'react'
import { CalendarHeatmap } from '@base-ui/react/calendar-heatmap'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the CalendarHeatmap suites. Upstream has no CalendarHeatmap: the decision at the end of
 * `docs/design/log/calendar-heatmap-research.md` is the spec.
 *
 * `Heatmap` renders March 2026 (today the 10th) in a Viewport, its Grid from the layout (a header
 * row of month headers, one row per weekday, or for `vertical` a header row of weekdays and one row
 * per week), a Legend of five items, an ActiveDay, and a button after them. The Grid's content is
 * queried by role and data attributes only: the web Grid renders the same rows itself.
 */
export const TODAY = '2026-03-10'
export const DATA: Record<string, number> = {
  '2026-03-02': 10,
  '2026-03-03': 1,
  '2026-03-10': 4,
  '2026-03-17': 7,
  '2026-03-31': 2,
}

export interface HeatmapProps {
  rootProps?: Record<string, any>
  caption?: boolean
  legend?: boolean
}

export function Heatmap(props: HeatmapProps) {
  const { rootProps = {}, caption = false, legend = true } = props
  return (
    <div>
      <CalendarHeatmap.Root
        data={DATA}
        start="2026-03-01"
        end="2026-03-31"
        today={TODAY}
        data-testid="root"
        {...rootProps}
      >
        <CalendarHeatmap.Viewport data-testid="viewport">
          <CalendarHeatmap.Grid data-testid="grid">
            {(layout: any) => (
              <React.Fragment>
                {caption && <CalendarHeatmap.Caption>Contributions</CalendarHeatmap.Caption>}
                {layout.orientation === 'horizontal' ? (
                  <CalendarHeatmap.GridHeader>
                    <CalendarHeatmap.GridRow>
                      <CalendarHeatmap.CornerCell />
                      {layout.months.map((month: any) => (
                        <CalendarHeatmap.MonthHeader key={month.month} month={month.month} />
                      ))}
                    </CalendarHeatmap.GridRow>
                  </CalendarHeatmap.GridHeader>
                ) : (
                  <CalendarHeatmap.GridHeader>
                    <CalendarHeatmap.GridRow>
                      <CalendarHeatmap.CornerCell />
                      {layout.weekdays.map((weekday: any) => (
                        <CalendarHeatmap.WeekdayHeader
                          key={weekday.weekday}
                          weekday={weekday.weekday}
                        />
                      ))}
                    </CalendarHeatmap.GridRow>
                  </CalendarHeatmap.GridHeader>
                )}
                <CalendarHeatmap.GridBody>
                  {layout.rows.map((row: any) => (
                    <CalendarHeatmap.GridRow key={row.key}>
                      {row.weekday && <CalendarHeatmap.WeekdayHeader weekday={row.weekday.weekday} />}
                      {row.month && <CalendarHeatmap.MonthHeader month={row.month.month} />}
                      {row.days.map((day: any) => (
                        <CalendarHeatmap.Cell key={day.date} date={day.date} />
                      ))}
                    </CalendarHeatmap.GridRow>
                  ))}
                </CalendarHeatmap.GridBody>
              </React.Fragment>
            )}
          </CalendarHeatmap.Grid>
        </CalendarHeatmap.Viewport>
        {legend && (
          <CalendarHeatmap.Legend data-testid="legend">
            {[0, 1, 2, 3, 4].map((level) => (
              <CalendarHeatmap.LegendItem key={level} level={level} data-testid={`level-${level}`} />
            ))}
          </CalendarHeatmap.Legend>
        )}
        <CalendarHeatmap.ActiveDay data-testid="active" />
      </CalendarHeatmap.Root>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export const byId = (id: string) => screen.getByTestId(id)
export const grid = () => screen.getByRole('grid')

/** The day cell of `date`, padding included. */
export function cell(date: string) {
  const found = grid().querySelector<HTMLElement>(`[role="gridcell"][data-date="${date}"]`)
  if (!found) throw new Error(`No cell for ${date}`)
  return found
}

export const tabStops = () =>
  [...grid().querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]')].map(
    (element) => element.getAttribute('data-date'),
  )

export const focused = () => document.activeElement?.getAttribute('data-date') ?? null

export const reasons = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.map((call) => (call[1] as { reason: string }).reason)

const utc = (date: string) => new Date(`${date}T00:00:00Z`)

export function fullDate(date: string, locale = 'en-US') {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  }).format(utc(date))
}

/** A key pressed on `target`, focused first, as a key reaches only the focused element. */
export async function key(target: HTMLElement, name: string, init: Record<string, unknown> = {}) {
  await act(async () => {
    if (target.ownerDocument.activeElement !== target) target.focus()
  })
  await act(async () => {
    fireEvent.keyDown(target, { key: name, ...init })
  })
}
