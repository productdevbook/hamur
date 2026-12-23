import { useState } from 'react'
import { WheelPicker } from '@hamur/ui-react/wheel-picker'
import { play } from './_play'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const YEARS = Array.from({ length: 12 }, (_, index) => 2024 + index)

const daysIn = (year: number, month: string) =>
  Array.from(
    { length: new Date(Date.UTC(year, MONTHS.indexOf(month) + 1, 0)).getUTCDate() },
    (_, index) => index + 1,
  )

export default function WheelPickerExample() {
  const [month, setMonth] = useState('January')
  const [day, setDay] = useState(31)
  const [year, setYear] = useState(2027)
  return (
    <div className="stack">
      <WheelPicker.Root className="wheel-picker" aria-label="Date" {...play('Root')}>
        <div className="wheel-picker-labels">
          <WheelPicker.ColumnLabel className="wheel-picker-label" {...play('ColumnLabel')}>
            Month
          </WheelPicker.ColumnLabel>
          <WheelPicker.ColumnLabel className="wheel-picker-label" {...play('ColumnLabel')}>
            Day
          </WheelPicker.ColumnLabel>
          <WheelPicker.ColumnLabel className="wheel-picker-label" {...play('ColumnLabel')}>
            Year
          </WheelPicker.ColumnLabel>
        </div>
        <div className="wheel-picker-columns">
          <WheelPicker.Indicator className="wheel-picker-indicator" {...play('Indicator')} />
          <WheelPicker.Column
            className="wheel-picker-column"
            renderBeforeHydration
            items={MONTHS}
            value={month}
            {...play('Column', { onValueChange: setMonth })}
          >
            {(item: string) => (
              <WheelPicker.Item
                key={item}
                value={item}
                className="wheel-picker-item"
                {...play('Item')}
              >
                {item}
              </WheelPicker.Item>
            )}
          </WheelPicker.Column>
          <WheelPicker.Column
            className="wheel-picker-column"
            renderBeforeHydration
            items={daysIn(year, month)}
            value={day}
            {...play('Column', { onValueChange: setDay })}
          >
            {(item: number) => (
              <WheelPicker.Item
                key={item}
                value={item}
                className="wheel-picker-item"
                {...play('Item')}
              >
                {item}
              </WheelPicker.Item>
            )}
          </WheelPicker.Column>
          <WheelPicker.Column
            className="wheel-picker-column"
            renderBeforeHydration
            items={YEARS}
            value={year}
            {...play('Column', { onValueChange: setYear })}
          >
            {(item: number) => (
              <WheelPicker.Item
                key={item}
                value={item}
                className="wheel-picker-item"
                {...play('Item')}
              >
                {item}
              </WheelPicker.Item>
            )}
          </WheelPicker.Column>
        </div>
      </WheelPicker.Root>
      <p className="muted">
        Date: {month} {day}, {year}
      </p>
    </div>
  )
}
