import { Combobox } from '@hamur/ui-react/combobox'
import { play } from '../play'

const fruits = ['Apple', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango', 'Orange', 'Peach', 'Pear']

export default function ComboboxExample() {
  return (
    <Combobox.Root items={fruits} {...play('Root')}>
      <label className="field">
        <span className="select-label">Choose a fruit</span>
        <Combobox.InputGroup className="combobox" {...play('InputGroup')}>
          <Combobox.Input className="combobox-input" placeholder="e.g. Apple" {...play('Input')} />
          <Combobox.Clear
            className="combobox-button"
            aria-label="Clear selection"
            {...play('Clear')}
          >
            ×
          </Combobox.Clear>
          <Combobox.Trigger
            className="combobox-button"
            aria-label="Open popup"
            {...play('Trigger')}
          >
            <Combobox.Icon className="select-icon" {...play('Icon')} />
          </Combobox.Trigger>
        </Combobox.InputGroup>
      </label>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Combobox.Popup className="select-popup combobox-popup" {...play('Popup')}>
            <Combobox.Empty className="combobox-empty" {...play('Empty')}>
              No fruits found.
            </Combobox.Empty>
            <Combobox.List className="select-list" {...play('List')}>
              <Combobox.Collection {...play('Collection')}>
                {(fruit: string) => (
                  <Combobox.Item
                    key={fruit}
                    value={fruit}
                    className="select-item"
                    {...play('Item')}
                  >
                    <Combobox.ItemIndicator
                      className="select-item-indicator"
                      {...play('ItemIndicator')}
                    >
                      ✓
                    </Combobox.ItemIndicator>
                    <span className="select-item-text">{fruit}</span>
                  </Combobox.Item>
                )}
              </Combobox.Collection>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
