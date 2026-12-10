import * as React from 'react'
import {
  MentionInput,
  MentionInputCollection,
  MentionInputEmpty,
  MentionInputInput,
  MentionInputItem,
  MentionInputList,
  MentionInputPopup,
  MentionInputPortal,
  MentionInputPositioner,
} from '@/components/ui/mention-input'

const people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
const channels = ['general', 'design', 'engineering', 'releases', 'random']

// The popup lists people after @ and channels after #: the app swaps `items` on the query's trigger.
export default function MentionInputTriggersDemo() {
  const [trigger, setTrigger] = React.useState('@')
  return (
    <MentionInput
      trigger={['@', '#']}
      items={trigger === '#' ? channels : people}
      onQueryChange={(query) => {
        if (query) setTrigger(query.trigger)
      }}
    >
      <MentionInputInput
        aria-label="Message"
        placeholder="Message the team. Type @ for people, # for channels."
        className="w-md max-w-full"
      />
      <MentionInputPortal>
        <MentionInputPositioner>
          <MentionInputPopup>
            <MentionInputEmpty>No matches.</MentionInputEmpty>
            <MentionInputList aria-label={trigger === '#' ? 'Channels' : 'People'}>
              <MentionInputCollection>
                {(item: string) => (
                  <MentionInputItem key={item} value={item}>
                    {item}
                  </MentionInputItem>
                )}
              </MentionInputCollection>
            </MentionInputList>
          </MentionInputPopup>
        </MentionInputPositioner>
      </MentionInputPortal>
    </MentionInput>
  )
}
