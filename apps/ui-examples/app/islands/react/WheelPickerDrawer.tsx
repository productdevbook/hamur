import { useState } from 'react'
import { Drawer } from '@hamur/ui-react/drawer'
import { WheelPicker } from '@hamur/ui-react/wheel-picker'
import { play } from './_play'

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0'))

export default function WheelPickerDrawerExample() {
  const [hour, setHour] = useState('09')
  const [minute, setMinute] = useState('30')
  return (
    <Drawer.Root>
      <Drawer.Trigger className="button">
        Alarm at {hour}:{minute}
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="wheel-picker-backdrop" />
        <Drawer.Viewport className="wheel-picker-viewport">
          <Drawer.Popup className="wheel-picker-popup">
            <div className="wheel-picker-handle" />
            <Drawer.Content className="wheel-picker-sheet">
              <Drawer.Title className="wheel-picker-title">Alarm time</Drawer.Title>
              <WheelPicker.Root className="wheel-picker" aria-label="Alarm time" {...play('Root')}>
                <div className="wheel-picker-labels">
                  <WheelPicker.ColumnLabel className="wheel-picker-label" {...play('ColumnLabel')}>
                    Hour
                  </WheelPicker.ColumnLabel>
                  <WheelPicker.ColumnLabel className="wheel-picker-label" {...play('ColumnLabel')}>
                    Minute
                  </WheelPicker.ColumnLabel>
                </div>
                <div className="wheel-picker-columns">
                  <WheelPicker.Indicator
                    className="wheel-picker-indicator"
                    {...play('Indicator')}
                  />
                  <WheelPicker.Column
                    className="wheel-picker-column"
                    items={HOURS}
                    value={hour}
                    {...play('Column', { onValueChange: setHour })}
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
                    items={MINUTES}
                    value={minute}
                    {...play('Column', { onValueChange: setMinute })}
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
                </div>
              </WheelPicker.Root>
              <div className="wheel-picker-actions">
                <Drawer.Close className="button">Done</Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
