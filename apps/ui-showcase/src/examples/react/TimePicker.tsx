import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Listbox } from '@hamur/ui-react/listbox'
import { Popover } from '@hamur/ui-react/popover'
import { TimeField } from '@hamur/ui-react/time-field'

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
  const [value, setValue] = React.useState<TimeField.Root.Props['value']>('09:30')
  const [open, setOpen] = React.useState(false)
  return (
    <Field.Root className="field">
      <Field.Label>Start time</Field.Label>
      <Popover.Root open={open} onOpenChange={(next) => setOpen(next)}>
        <TimeField.Root
          className="date-field date-picker-control"
          locale="en-US"
          today="2026-11-07"
          hourCycle={12}
          value={value}
          onValueChange={(next) => setValue(next)}
        >
          <TimeField.Input className="date-field-input" />
          <Popover.Trigger className="date-picker-trigger" aria-label="Choose a time">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
            </svg>
          </Popover.Trigger>
        </TimeField.Root>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8}>
            <Popover.Popup className="popover time-picker-popup" aria-label="Choose a time">
              <Listbox.Root
                className="listbox time-picker-list"
                aria-label="Times"
                value={value}
                onValueChange={(next) => {
                  setValue(next)
                  setOpen(false)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setOpen(false)
                }}
              >
                {times.map((time) => (
                  <Listbox.Item
                    key={time.value}
                    value={time.value}
                    className="listbox-item"
                    onClick={() => setOpen(false)}
                  >
                    <Listbox.ItemIndicator className="listbox-item-indicator">
                      ✓
                    </Listbox.ItemIndicator>
                    <Listbox.ItemText className="listbox-item-text">{time.label}</Listbox.ItemText>
                  </Listbox.Item>
                ))}
              </Listbox.Root>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <p className="muted">Value: {value ?? 'none'}</p>
    </Field.Root>
  )
}
