import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { TimePicker } from '@hamur/ui-react/time-picker'
import type { TimeString } from '@hamur/ui-core'
import { play } from './_play'

export default function TimePickerColumnsExample() {
  const [locale, setLocale] = React.useState('en-GB')
  const [value, setValue] = React.useState<TimeString | null>(null)
  return (
    <div className="stack">
      <label className="field">
        Locale
        <select className="input" value={locale} onChange={(event) => setLocale(event.target.value)}>
          <option value="en-GB">en-GB (24-hour)</option>
          <option value="en-US">en-US (12-hour)</option>
        </select>
      </label>
      <Field.Root name="reminder" className="field">
        <Field.Label>Reminder</Field.Label>
        <TimePicker.Root
          locale={locale}
          step={300}
          value={value}
          {...play('Root', { onValueChange: setValue })}
        >
          <TimePicker.Control className="date-field date-picker-control" {...play('Control')}>
            <TimePicker.Input className="date-field-input" {...play('Input')} />
            <TimePicker.Trigger className="date-picker-trigger" {...play('Trigger')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
              </svg>
            </TimePicker.Trigger>
          </TimePicker.Control>
          <TimePicker.Portal {...play('Portal')}>
            <TimePicker.Positioner sideOffset={8} {...play('Positioner')}>
              <TimePicker.Popup className="popover time-picker-popup" {...play('Popup')}>
                <TimePicker.Columns className="time-picker-columns" {...play('Columns')}>
                  {(['hour', 'minute', 'dayPeriod'] as const).map((type) => (
                    <div key={type} className="time-picker-column-group">
                      <TimePicker.ColumnLabel
                        type={type}
                        className="time-picker-column-label"
                        {...play('ColumnLabel')}
                      />
                      <TimePicker.Column
                        type={type}
                        className="time-picker-column"
                        {...play('Column')}
                      />
                    </div>
                  ))}
                </TimePicker.Columns>
                <TimePicker.Close className="date-picker-preset date-picker-close" {...play('Close')}>
                  Done
                </TimePicker.Close>
              </TimePicker.Popup>
            </TimePicker.Positioner>
          </TimePicker.Portal>
        </TimePicker.Root>
      </Field.Root>
      <p className="muted">Value: {value ?? 'none'}</p>
    </div>
  )
}
