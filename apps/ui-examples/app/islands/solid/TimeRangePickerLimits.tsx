import { For, createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { TimeRangePicker } from '@hamur/ui-solid/time-range-picker'
import type { TimeRange } from '@hamur/ui-core'
import { play } from './_play'

export default function TimeRangePickerLimitsExample() {
  const [hours, setHours] = createSignal<TimeRange | null>(null)
  return (
    <div class="stack">
      <Field.Root name="hours" class="field">
        <Field.Label>Opening hours</Field.Label>
        <TimeRangePicker.Root
          locale="en-US"
          min="09:00"
          max="17:00"
          value={hours()}
          {...play('Root', { onValueChange: setHours })}
        >
          <TimeRangePicker.Control class="date-field date-picker-control" {...play('Control')}>
            <TimeRangePicker.Input
              type="start"
              class="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <TimeRangePicker.Separator class="date-range-picker-separator" {...play('Separator')}>
              –
            </TimeRangePicker.Separator>
            <TimeRangePicker.Input
              type="end"
              class="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <TimeRangePicker.Clear class="date-field-clear" {...play('Clear')}>
              ×
            </TimeRangePicker.Clear>
            <TimeRangePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
              </svg>
            </TimeRangePicker.Trigger>
          </TimeRangePicker.Control>
          <TimeRangePicker.Portal {...play('Portal')}>
            <TimeRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <TimeRangePicker.Popup class="popover time-picker-popup" {...play('Popup')}>
                <TimeRangePicker.List class="time-picker-list" step={1800} {...play('List')}>
                  {(list) => (
                    <For each={list.options} keyed={(option) => option.key}>
                      {(option) => (
                        <TimeRangePicker.Option
                          option={option()}
                          class="time-picker-option"
                          {...play('Option')}
                        />
                      )}
                    </For>
                  )}
                </TimeRangePicker.List>
              </TimeRangePicker.Popup>
            </TimeRangePicker.Positioner>
          </TimeRangePicker.Portal>
        </TimeRangePicker.Root>
      </Field.Root>
      <p class="muted">Hours: {hours() ? `${hours()!.start} to ${hours()!.end}` : 'none'}</p>
    </div>
  )
}
