import { createSignal, For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Listbox } from '@hamur/ui-solid/listbox'
import { Popover } from '@hamur/ui-solid/popover'
import { TimeField, type TimeFieldRootProps } from '@hamur/ui-solid/time-field'

const pad = (number: number) => String(number).padStart(2, '0')
const times = Array.from({ length: 96 }, (_, index) => {
  const hour = Math.floor(index / 4)
  const minute = (index % 4) * 15
  return {
    value: `${pad(hour)}:${pad(minute)}`,
    label: `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'AM' : 'PM'}`,
  }
})

export default function TimePickerExample() {
  const [value, setValue] = createSignal<TimeFieldRootProps['value']>('09:30')
  const [open, setOpen] = createSignal(false)
  return (
    <Field.Root class="field">
      <Field.Label>Start time</Field.Label>
      <Popover.Root open={open()} onOpenChange={(next) => setOpen(next)}>
        <TimeField.Root
          class="date-field date-picker-control"
          locale="en-US"
          today="2026-11-07"
          hourCycle={12}
          value={value()}
          onValueChange={(next) => setValue(next)}
        >
          <TimeField.Input class="date-field-input" />
          <Popover.Trigger class="date-picker-trigger" aria-label="Choose a time">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
            </svg>
          </Popover.Trigger>
        </TimeField.Root>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8}>
            <Popover.Popup class="popover time-picker-popup" aria-label="Choose a time">
              <Listbox.Root
                class="listbox time-picker-list"
                aria-label="Times"
                value={value()}
                onValueChange={(next) => {
                  setValue(next)
                  setOpen(false)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setOpen(false)
                }}
              >
                <For each={times}>
                  {(time) => (
                    <Listbox.Item
                      value={time.value}
                      class="listbox-item"
                      onClick={() => setOpen(false)}
                    >
                      <Listbox.ItemIndicator class="listbox-item-indicator">
                        ✓
                      </Listbox.ItemIndicator>
                      <Listbox.ItemText class="listbox-item-text">{time.label}</Listbox.ItemText>
                    </Listbox.Item>
                  )}
                </For>
              </Listbox.Root>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <p class="muted">Value: {value() ?? 'none'}</p>
    </Field.Root>
  )
}
