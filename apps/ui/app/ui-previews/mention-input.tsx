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
} from '@hamur/ui/react/mention-input'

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

export default function MentionInputDemo() {
  return (
    <MentionInput
      items={people}
      itemToInsertText={(person: Person, trigger: string) => `${trigger}${person.handle}`}
    >
      <MentionInputInput
        aria-label="Comment"
        placeholder="Leave a comment. Type @ to mention a teammate."
        className="w-md max-w-full"
      />
      <MentionInputPortal>
        <MentionInputPositioner>
          <MentionInputPopup>
            <MentionInputEmpty>No teammates found.</MentionInputEmpty>
            <MentionInputList aria-label="Teammates">
              <MentionInputCollection>
                {(person: Person) => (
                  <MentionInputItem key={person.handle} value={person}>
                    {person.label}
                    <span className="ms-auto text-xs text-muted-foreground">@{person.handle}</span>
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
