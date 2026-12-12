import { For, createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { TimePicker } from '@hamur/ui-solid/time-picker'
import type { TimeString } from '@hamur/ui-core'
import { play } from './_play'

export default function TimePickerExample() {
  const [value, setValue] = createSignal<TimeString | null>('09:30')
  return (
    <div class="stack">
      <Field.Root name="start" class="field">
        <Field.Label>Start time</Field.Label>
        <TimePicker.Root
          locale="en-US"
          min="07:00"
          max="20:00"
          value={value()}
          {...play('Root', { onValueChange: setValue })}
        >
          <TimePicker.Control class="date-field date-picker-control" {...play('Control')}>
            <TimePicker.Input class="date-field-input" {...play('Input')} />
            <TimePicker.Clear class="date-field-clear" {...play('Clear')}>
              ×
            </TimePicker.Clear>
            <TimePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
              </svg>
            </TimePicker.Trigger>
          </TimePicker.Control>
          <TimePicker.Portal {...play('Portal')}>
            <TimePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <TimePicker.Popup class="popover time-picker-popup" {...play('Popup')}>
                <TimePicker.List class="time-picker-list" step={900} {...play('List')}>
                  {(list) => (
                    <For each={list.options} keyed={(option) => option.key}>
                      {(option) => (
                        <TimePicker.Option
                          option={option()}
                          class="time-picker-option"
                          {...play('Option')}
                        />
                      )}
                    </For>
                  )}
                </TimePicker.List>
              </TimePicker.Popup>
            </TimePicker.Positioner>
          </TimePicker.Portal>
        </TimePicker.Root>
      </Field.Root>
      <p class="muted">Value: {value() ?? 'none'}</p>
    </div>
  )
}
