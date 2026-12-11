import { Combobox } from '@hamur/ui-solid/combobox'
import { play } from './_play'

const fruits = ['Apple', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango', 'Orange', 'Peach', 'Pear']

export default function ComboboxExample() {
  return (
    <Combobox.Root items={fruits} {...play('Root')}>
      <label class="field">
        <span class="select-label">Choose a fruit</span>
        <Combobox.InputGroup class="combobox" {...play('InputGroup')}>
          <Combobox.Input class="combobox-input" placeholder="e.g. Apple" {...play('Input')} />
          <Combobox.Clear class="combobox-button" aria-label="Clear selection" {...play('Clear')}>
            ×
          </Combobox.Clear>
          <Combobox.Trigger class="combobox-button" aria-label="Open popup" {...play('Trigger')}>
            <Combobox.Icon class="select-icon" {...play('Icon')} />
          </Combobox.Trigger>
        </Combobox.InputGroup>
      </label>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Combobox.Popup class="select-popup combobox-popup" {...play('Popup')}>
            <Combobox.Empty class="combobox-empty" {...play('Empty')}>
              No fruits found.
            </Combobox.Empty>
            <Combobox.List class="select-list" {...play('List')}>
              <Combobox.Collection {...play('Collection')}>
                {(fruit: string) => (
                  <Combobox.Item value={fruit} class="select-item" {...play('Item')}>
                    <Combobox.ItemIndicator
                      class="select-item-indicator"
                      {...play('ItemIndicator')}
                    >
                      ✓
                    </Combobox.ItemIndicator>
                    <span class="select-item-text">{fruit}</span>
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
