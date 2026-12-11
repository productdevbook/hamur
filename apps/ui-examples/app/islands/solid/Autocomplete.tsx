import { Autocomplete } from '@hamur/ui-solid/autocomplete'
import { play } from './_play'

const tags = ['feature', 'fix', 'bug', 'docs', 'internal', 'mobile', 'performance', 'release']

export default function AutocompleteExample() {
  return (
    <Autocomplete.Root items={tags} {...play('Root')}>
      <label class="field">
        <span class="select-label">Search tags</span>
        <Autocomplete.Input class="input" placeholder="e.g. feature" {...play('Input')} />
      </label>
      <Autocomplete.Portal {...play('Portal')}>
        <Autocomplete.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Autocomplete.Popup class="select-popup combobox-popup" {...play('Popup')}>
            <Autocomplete.Empty class="combobox-empty" {...play('Empty')}>
              No tags found.
            </Autocomplete.Empty>
            <Autocomplete.List class="select-list" {...play('List')}>
              <Autocomplete.Collection {...play('Collection')}>
                {(tag: string) => (
                  <Autocomplete.Item value={tag} class="select-item plain" {...play('Item')}>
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
