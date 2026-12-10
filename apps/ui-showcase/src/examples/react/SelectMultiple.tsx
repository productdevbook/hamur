import { Select } from '@hamur/ui-react/select'
import { play } from '../play'

const languages = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  java: 'Java',
  csharp: 'C#',
  php: 'PHP',
  cpp: 'C++',
  rust: 'Rust',
  go: 'Go',
  swift: 'Swift',
}

type Language = keyof typeof languages

const values = Object.keys(languages) as Language[]

function renderValue(value: Language[]) {
  if (value.length === 0) {
    return 'Select languages'
  }
  const firstLanguage = languages[value[0]]
  const additionalLanguages = value.length > 1 ? ` (+${value.length - 1} more)` : ''
  return firstLanguage + additionalLanguages
}

export default function SelectMultipleExample() {
  return (
    <Select.Root multiple defaultValue={['javascript', 'typescript']} {...play('Root')}>
      <div className="field">
        <Select.Label className="select-label" {...play('Label')}>
          Languages
        </Select.Label>
        <Select.Trigger className="select" {...play('Trigger')}>
          <Select.Value className="select-value" {...play('Value')}>
            {renderValue}
          </Select.Value>
          <Select.Icon className="select-icon" {...play('Icon')} />
        </Select.Trigger>
      </div>
      <Select.Portal {...play('Portal')}>
        <Select.Positioner
          className="select-positioner"
          sideOffset={6}
          alignItemWithTrigger={false}
          {...play('Positioner')}
        >
          <Select.Popup className="select-popup select-list" {...play('Popup')}>
            {values.map((value) => (
              <Select.Item key={value} value={value} className="select-item" {...play('Item')}>
                <Select.ItemIndicator className="select-item-indicator" {...play('ItemIndicator')}>
                  ✓
                </Select.ItemIndicator>
                <Select.ItemText className="select-item-text" {...play('ItemText')}>
                  {languages[value]}
                </Select.ItemText>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
