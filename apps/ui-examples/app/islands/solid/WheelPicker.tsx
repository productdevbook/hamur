import { createSignal } from 'solid-js'
import { WheelPicker } from '@hamur/ui-solid/wheel-picker'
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
  const [month, setMonth] = createSignal('January')
  const [day, setDay] = createSignal(31)
  const [year, setYear] = createSignal(2027)
  return (
    <div class="stack">
      <WheelPicker.Root class="wheel-picker" aria-label="Date" {...play('Root')}>
        <div class="wheel-picker-labels">
          <WheelPicker.ColumnLabel class="wheel-picker-label" {...play('ColumnLabel')}>
            Month
          </WheelPicker.ColumnLabel>
          <WheelPicker.ColumnLabel class="wheel-picker-label" {...play('ColumnLabel')}>
            Day
          </WheelPicker.ColumnLabel>
          <WheelPicker.ColumnLabel class="wheel-picker-label" {...play('ColumnLabel')}>
            Year
          </WheelPicker.ColumnLabel>
        </div>
        <div class="wheel-picker-columns">
          <WheelPicker.Indicator class="wheel-picker-indicator" {...play('Indicator')} />
          <WheelPicker.Column
            class="wheel-picker-column"
            renderBeforeHydration
            items={MONTHS}
            value={month()}
            {...play('Column', { onValueChange: (next: string) => setMonth(next) })}
          >
            {(item: string) => (
              <WheelPicker.Item value={item} class="wheel-picker-item" {...play('Item')}>
                {item}
              </WheelPicker.Item>
            )}
          </WheelPicker.Column>
          <WheelPicker.Column
            class="wheel-picker-column"
            renderBeforeHydration
            items={daysIn(year(), month())}
            value={day()}
            {...play('Column', { onValueChange: (next: number) => setDay(next) })}
          >
            {(item: number) => (
              <WheelPicker.Item value={item} class="wheel-picker-item" {...play('Item')}>
                {item}
              </WheelPicker.Item>
            )}
          </WheelPicker.Column>
          <WheelPicker.Column
            class="wheel-picker-column"
            renderBeforeHydration
            items={YEARS}
            value={year()}
            {...play('Column', { onValueChange: (next: number) => setYear(next) })}
          >
            {(item: number) => (
              <WheelPicker.Item value={item} class="wheel-picker-item" {...play('Item')}>
                {item}
              </WheelPicker.Item>
            )}
          </WheelPicker.Column>
        </div>
      </WheelPicker.Root>
      <p class="muted">
        Date: {month()} {day()}, {year()}
      </p>
    </div>
  )
}
