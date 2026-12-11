import { MentionInput } from '@hamur/ui-solid/mention-input'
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
      <label class="field">
        <span class="select-label">Comment</span>
        <MentionInput.Input
          class="textarea mention-input"
          placeholder="Type @ to mention a teammate"
          {...play('Input')}
        />
      </label>
      <MentionInput.Portal {...play('Portal')}>
        <MentionInput.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <MentionInput.Popup class="select-popup mention-input-popup" {...play('Popup')}>
            <MentionInput.Empty class="combobox-empty" {...play('Empty')}>
              No teammates found.
            </MentionInput.Empty>
            <MentionInput.List aria-label="Teammates" class="select-list" {...play('List')}>
              <MentionInput.Collection {...play('Collection')}>
                {(person: Person) => (
                  <MentionInput.Item
                    value={person}
                    class="select-item mention-input-item"
                    {...play('Item')}
                  >
                    {person.label}
                    <span class="mention-input-handle">@{person.handle}</span>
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
