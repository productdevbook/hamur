import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { TimeRangePicker } from '@hamur/ui-react/time-range-picker'
import type { TimeRange } from '@hamur/ui-core'
import { play } from './_play'

export default function TimeRangePickerLimitsExample() {
  const [hours, setHours] = React.useState<TimeRange | null>(null)
  return (
    <div className="stack">
      <Field.Root name="hours" className="field">
        <Field.Label>Opening hours</Field.Label>
        <TimeRangePicker.Root
          locale="en-US"
          min="09:00"
          max="17:00"
          value={hours}
          {...play('Root', { onValueChange: setHours })}
        >
          <TimeRangePicker.Control className="date-field date-picker-control" {...play('Control')}>
            <TimeRangePicker.Input
              type="start"
              className="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <TimeRangePicker.Separator
              className="date-range-picker-separator"
              {...play('Separator')}
            >
              –
            </TimeRangePicker.Separator>
            <TimeRangePicker.Input
              type="end"
              className="date-field-input date-range-picker-input"
              {...play('Input')}
            />
            <TimeRangePicker.Clear className="date-field-clear" {...play('Clear')}>
              ×
            </TimeRangePicker.Clear>
            <TimeRangePicker.Trigger className="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
              </svg>
            </TimeRangePicker.Trigger>
          </TimeRangePicker.Control>
          <TimeRangePicker.Portal {...play('Portal')}>
            <TimeRangePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <TimeRangePicker.Popup className="popover time-picker-popup" {...play('Popup')}>
                <TimeRangePicker.List className="time-picker-list" step={1800} {...play('List')}>
                  {({ options }) =>
                    options.map((option) => (
                      <TimeRangePicker.Option
                        key={option.key}
                        option={option}
                        className="time-picker-option"
                        {...play('Option')}
                      />
                    ))
                  }
                </TimeRangePicker.List>
              </TimeRangePicker.Popup>
            </TimeRangePicker.Positioner>
          </TimeRangePicker.Portal>
        </TimeRangePicker.Root>
      </Field.Root>
      <p className="muted">Hours: {hours ? `${hours.start} to ${hours.end}` : 'none'}</p>
    </div>
  )
}
