import { createSignal } from 'solid-js'
import { MentionInput, type MentionInputQuery } from '@hamur/ui-solid/mention-input'
import { play } from './_play'

const people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
const channels = ['general', 'design', 'engineering', 'releases', 'random']
const triggers = ['@', '#']

export default function MentionInputTriggersExample() {
  const [trigger, setTrigger] = createSignal('@')
  const onQueryChange = (query: MentionInputQuery | null) => {
    if (query) setTrigger(query.trigger)
  }
  return (
    <MentionInput.Root
      trigger={triggers}
      items={trigger() === '#' ? channels : people}
      {...play('Root', { onQueryChange })}
    >
      <label class="field">
        <span class="select-label">Message</span>
        <MentionInput.Input
          class="textarea mention-input"
          placeholder="Type @ for people, # for channels"
          {...play('Input')}
        />
      </label>
      <MentionInput.Portal {...play('Portal')}>
        <MentionInput.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <MentionInput.Popup class="select-popup mention-input-popup" {...play('Popup')}>
            <MentionInput.Empty class="combobox-empty" {...play('Empty')}>
              No matches.
            </MentionInput.Empty>
            <MentionInput.List
              aria-label={trigger() === '#' ? 'Channels' : 'People'}
              class="select-list"
              {...play('List')}
            >
              <MentionInput.Collection {...play('Collection')}>
                {(item: string) => (
                  <MentionInput.Item value={item} class="select-item plain" {...play('Item')}>
                    {trigger() === '#' ? `#${item}` : item}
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
