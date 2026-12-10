import { createSignal, For } from 'solid-js'
import { Calendar } from '@hamur/ui-solid/calendar'
import { DateRangePicker } from '@hamur/ui-solid/date-range-picker'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

export default function DateRangePickerExample() {
  const [stay, setStay] = createSignal<{ start: string; end: string } | null>(null)
  return (
    <div class="stack">
      <Field.Root class="field">
        <Field.Label>Stay</Field.Label>
        <DateRangePicker.Root
          locale="en-US"
          today="2026-11-07"
          {...play('Root', { onValueChange: setStay })}
        >
          <DateRangePicker.Control class="date-field date-picker-control" {...play('Control')}>
            <DateRangePicker.Input
              type="start"
              class="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <DateRangePicker.Separator class="date-range-picker-separator" {...play('Separator')}>
              –
            </DateRangePicker.Separator>
            <DateRangePicker.Input
              {...play('Input')}
              type="end"
              class="date-field-input date-range-picker-input"
            />
            <DateRangePicker.Clear class="date-field-clear" {...play('Clear')}>
              ×
            </DateRangePicker.Clear>
            <DateRangePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </DateRangePicker.Trigger>
          </DateRangePicker.Control>
          <DateRangePicker.Portal {...play('Portal')}>
            <DateRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <DateRangePicker.Popup class="popover date-picker-popup" {...play('Popup')}>
                <DateRangePicker.Calendar class="calendar" {...play('Calendar')}>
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
                                <Calendar.HeaderCell
                                  weekday={weekday.index}
                                  class="calendar-weekday"
                                />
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
                </DateRangePicker.Calendar>
                <DateRangePicker.Close class="button date-picker-close" {...play('Close')}>
                  Close
                </DateRangePicker.Close>
              </DateRangePicker.Popup>
            </DateRangePicker.Positioner>
          </DateRangePicker.Portal>
        </DateRangePicker.Root>
      </Field.Root>
      <p class="muted">Stay: {stay() ? `${stay()!.start} to ${stay()!.end}` : 'none'}</p>
    </div>
  )
}
