import { Autocomplete } from '@hamur/ui-react/autocomplete'
import { play } from './_play'

const tags = ['feature', 'fix', 'bug', 'docs', 'internal', 'mobile', 'performance', 'release']

export default function AutocompleteExample() {
  return (
    <Autocomplete.Root items={tags} {...play('Root')}>
      <label className="field">
        <span className="select-label">Search tags</span>
        <Autocomplete.Input className="input" placeholder="e.g. feature" {...play('Input')} />
      </label>
      <Autocomplete.Portal {...play('Portal')}>
        <Autocomplete.Positioner
          className="select-positioner"
          sideOffset={6}
          {...play('Positioner')}
        >
          <Autocomplete.Popup className="select-popup combobox-popup" {...play('Popup')}>
            <Autocomplete.Empty className="combobox-empty" {...play('Empty')}>
              No tags found.
            </Autocomplete.Empty>
            <Autocomplete.List className="select-list" {...play('List')}>
              <Autocomplete.Collection {...play('Collection')}>
                {(tag: string) => (
                  <Autocomplete.Item
                    key={tag}
                    value={tag}
                    className="select-item plain"
                    {...play('Item')}
                  >
                    {tag}
                  </Autocomplete.Item>
                )}
              </Autocomplete.Collection>
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
