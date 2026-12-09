import { afterEach, describe, it } from 'vitest'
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
} from '../../react/mention-input.tsx'
import * as styles from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectEnterInserts,
  expectField,
  expectPopup,
  label,
  listLabel,
  people,
  typeQuery,
} from '../mention-input-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  input: cn(styles.mentionInputInputClassName, 'mt-7'),
  positioner: styles.mentionInputPositionerClassName,
  popup: styles.mentionInputPopupClassName,
  list: styles.mentionInputListClassName,
  item: styles.mentionInputItemClassName,
  empty: styles.mentionInputEmptyClassName,
}

function Example() {
  return (
    <MentionInput items={people}>
      <MentionInputInput className="mt-7" aria-label={label} />
      <MentionInputPortal>
        <MentionInputPositioner>
          <MentionInputPopup>
            <MentionInputEmpty>No one found.</MentionInputEmpty>
            <MentionInputList aria-label={listLabel}>
              <MentionInputCollection>
                {(person: string) => (
                  <MentionInputItem key={person} value={person}>
                    {person}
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

describe('MentionInput', () => {
  it('renders the textarea field with no popup', async () => {
    await render(<Example />)
    expectField(classNames)
  })

  it('opens the popup at "@al" with the matching people, the first highlighted', async () => {
    await render(<Example />)
    await typeQuery(interact)
    expectPopup(classNames)
  })

  it('inserts the highlighted person on Enter', async () => {
    await render(<Example />)
    await typeQuery(interact)
    await expectEnterInserts(interact)
  })
})
