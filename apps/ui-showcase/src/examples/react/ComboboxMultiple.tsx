import { Combobox } from '@hamur/ui-react/combobox'
import { play } from '../play'

interface ProgrammingLanguage {
  id: string
  value: string
}

const langs: ProgrammingLanguage[] = [
  { id: 'js', value: 'JavaScript' },
  { id: 'ts', value: 'TypeScript' },
  { id: 'py', value: 'Python' },
  { id: 'java', value: 'Java' },
  { id: 'cpp', value: 'C++' },
  { id: 'cs', value: 'C#' },
  { id: 'php', value: 'PHP' },
  { id: 'ruby', value: 'Ruby' },
  { id: 'go', value: 'Go' },
  { id: 'rust', value: 'Rust' },
  { id: 'swift', value: 'Swift' },
]

export default function ComboboxMultipleExample() {
  return (
    <Combobox.Root items={langs} multiple {...play('Root')}>
      <div className="field">
        <label className="select-label" htmlFor="combobox-languages">
          Programming languages
        </label>
        <Combobox.InputGroup className="combobox combobox-chips-group" {...play('InputGroup')}>
          <Combobox.Value {...play('Value')}>
            {(value: ProgrammingLanguage[]) => (
              <Combobox.Chips
                className="combobox-chips"
                aria-label={value.length > 0 ? 'Selected languages' : undefined}
                {...play('Chips')}
              >
                {value.map((language) => (
                  <Combobox.Chip
                    key={language.id}
                    className="combobox-chip"
                    aria-label={language.value}
                    aria-description="Press Backspace or Delete to remove"
                    {...play('Chip')}
                  >
                    {language.value}
                    <Combobox.ChipRemove
                      className="combobox-chip-remove"
                      aria-label={`Remove ${language.value}`}
                      {...play('ChipRemove')}
                    >
                      ×
                    </Combobox.ChipRemove>
                  </Combobox.Chip>
                ))}
                <Combobox.Input
                  id="combobox-languages"
                  className="combobox-input"
                  placeholder={value.length > 0 ? '' : 'e.g. TypeScript'}
                  aria-description={
                    value.length > 0
                      ? `${value.length} selected. From the start of the input, press Left Arrow to focus the selected items`
                      : undefined
                  }
                  {...play('Input')}
                />
              </Combobox.Chips>
            )}
          </Combobox.Value>
        </Combobox.InputGroup>
      </div>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Combobox.Popup className="select-popup combobox-popup" {...play('Popup')}>
            <Combobox.Empty className="combobox-empty" {...play('Empty')}>
              No languages found.
            </Combobox.Empty>
            <Combobox.List className="select-list" {...play('List')}>
              <Combobox.Collection {...play('Collection')}>
                {(language: ProgrammingLanguage) => (
                  <Combobox.Item
                    key={language.id}
                    value={language}
                    className="select-item"
                    {...play('Item')}
                  >
                    <Combobox.ItemIndicator
                      className="select-item-indicator"
                      {...play('ItemIndicator')}
                    >
                      ✓
                    </Combobox.ItemIndicator>
                    <span className="select-item-text">{language.value}</span>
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
