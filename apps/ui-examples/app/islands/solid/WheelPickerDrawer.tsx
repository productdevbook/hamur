import { createSignal } from 'solid-js'
import { Drawer } from '@hamur/ui-solid/drawer'
import { WheelPicker } from '@hamur/ui-solid/wheel-picker'
import { play } from './_play'

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0'))

export default function WheelPickerDrawerExample() {
  const [hour, setHour] = createSignal('09')
  const [minute, setMinute] = createSignal('30')
  return (
    <Drawer.Root>
      <Drawer.Trigger class="button">
        Alarm at {hour()}:{minute()}
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop class="wheel-picker-backdrop" />
        <Drawer.Viewport class="wheel-picker-viewport">
          <Drawer.Popup class="wheel-picker-popup">
            <div class="wheel-picker-handle" />
            <Drawer.Content class="wheel-picker-sheet">
              <Drawer.Title class="wheel-picker-title">Alarm time</Drawer.Title>
              <WheelPicker.Root class="wheel-picker" aria-label="Alarm time" {...play('Root')}>
                <div class="wheel-picker-labels">
                  <WheelPicker.ColumnLabel class="wheel-picker-label" {...play('ColumnLabel')}>
                    Hour
                  </WheelPicker.ColumnLabel>
                  <WheelPicker.ColumnLabel class="wheel-picker-label" {...play('ColumnLabel')}>
                    Minute
                  </WheelPicker.ColumnLabel>
                </div>
                <div class="wheel-picker-columns">
                  <WheelPicker.Indicator class="wheel-picker-indicator" {...play('Indicator')} />
                  <WheelPicker.Column
                    class="wheel-picker-column"
                    items={HOURS}
                    value={hour()}
                    {...play('Column', { onValueChange: (next: string) => setHour(next) })}
                  >
                    {(item: string) => (
                      <WheelPicker.Item value={item} class="wheel-picker-item" {...play('Item')}>
                        {item}
                      </WheelPicker.Item>
                    )}
                  </WheelPicker.Column>
                  <WheelPicker.Column
                    class="wheel-picker-column"
                    items={MINUTES}
                    value={minute()}
                    {...play('Column', { onValueChange: (next: string) => setMinute(next) })}
                  >
                    {(item: string) => (
                      <WheelPicker.Item value={item} class="wheel-picker-item" {...play('Item')}>
                        {item}
                      </WheelPicker.Item>
                    )}
                  </WheelPicker.Column>
                </div>
              </WheelPicker.Root>
              <div class="wheel-picker-actions">
                <Drawer.Close class="button">Done</Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
