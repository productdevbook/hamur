import { MentionInput } from '@hamur/ui-react/mention-input'
import { play } from './_play'

interface Person {
  label: string
  handle: string
}

const people: Person[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
  { label: 'Farah Haddad', handle: 'farah' },
]

const insertText = (person: Person, trigger: string) => `${trigger}${person.handle}`

export default function MentionInputExample() {
  return (
    <MentionInput.Root items={people} itemToInsertText={insertText} {...play('Root')}>
      <label className="field">
        <span className="select-label">Comment</span>
        <MentionInput.Input
          className="textarea mention-input"
          placeholder="Type @ to mention a teammate"
          {...play('Input')}
        />
      </label>
      <MentionInput.Portal {...play('Portal')}>
        <MentionInput.Positioner
          className="select-positioner"
          sideOffset={6}
          {...play('Positioner')}
        >
          <MentionInput.Popup className="select-popup mention-input-popup" {...play('Popup')}>
            <MentionInput.Empty className="combobox-empty" {...play('Empty')}>
              No teammates found.
            </MentionInput.Empty>
            <MentionInput.List aria-label="Teammates" className="select-list" {...play('List')}>
              <MentionInput.Collection {...play('Collection')}>
                {(person: Person) => (
                  <MentionInput.Item
                    key={person.handle}
                    value={person}
                    className="select-item mention-input-item"
                    {...play('Item')}
                  >
                    {person.label}
                    <span className="mention-input-handle">@{person.handle}</span>
                  </MentionInput.Item>
                )}
              </MentionInput.Collection>
            </MentionInput.List>
          </MentionInput.Popup>
        </MentionInput.Positioner>
      </MentionInput.Portal>
    </MentionInput.Root>
  )
}
