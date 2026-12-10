import * as React from 'react'
import { MentionInput, type MentionInputQuery } from '@hamur/ui-react/mention-input'
import { play } from '../play'

const people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
const channels = ['general', 'design', 'engineering', 'releases', 'random']
const triggers = ['@', '#']

export default function MentionInputTriggersExample() {
  const [trigger, setTrigger] = React.useState('@')
  const onQueryChange = (query: MentionInputQuery | null) => {
    if (query) setTrigger(query.trigger)
  }
  return (
    <MentionInput.Root
      trigger={triggers}
      items={trigger === '#' ? channels : people}
      {...play('Root', { onQueryChange })}
    >
      <label className="field">
        <span className="select-label">Message</span>
        <MentionInput.Input
          className="textarea mention-input"
          placeholder="Type @ for people, # for channels"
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
              No matches.
            </MentionInput.Empty>
            <MentionInput.List
              aria-label={trigger === '#' ? 'Channels' : 'People'}
              className="select-list"
              {...play('List')}
            >
              <MentionInput.Collection {...play('Collection')}>
                {(item: string) => (
                  <MentionInput.Item
                    key={item}
                    value={item}
                    className="select-item plain"
                    {...play('Item')}
                  >
                    {trigger === '#' ? `#${item}` : item}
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
