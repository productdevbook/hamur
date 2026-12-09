import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'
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
} from '../../vue/mention-input'
import {
  expectEnterInserts,
  expectField,
  expectPopup,
  label,
  listLabel,
  people,
  typeQuery,
} from '../mention-input-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  input: cn(styles.mentionInputInputClassName, 'mt-7'),
  positioner: styles.mentionInputPositionerClassName,
  popup: styles.mentionInputPopupClassName,
  list: styles.mentionInputListClassName,
  item: styles.mentionInputItemClassName,
  empty: styles.mentionInputEmptyClassName,
}

async function act(action: () => void) {
  action()
  await nextTick()
}

// The people go through MentionInputCollection, whose slot Base UI calls with each matching one.
const example = () =>
  h(MentionInput, { items: people }, () => [
    h(MentionInputInput, { class: 'mt-7', 'aria-label': label }),
    h(MentionInputPortal, null, () =>
      h(MentionInputPositioner, null, () =>
        h(MentionInputPopup, null, () => [
          h(MentionInputEmpty, null, () => 'No one found.'),
          h(MentionInputList, { 'aria-label': listLabel }, () =>
            h(MentionInputCollection, null, {
              default: (person: string) =>
                h(MentionInputItem, { key: person, value: person }, () => person),
            }),
          ),
        ]),
      ),
    ),
  ])

describe('MentionInput', () => {
  it('renders the textarea field with no popup', async () => {
    await render(example)
    expectField(classNames)
  })

  it('opens the popup at "@al" with the matching people, the first highlighted', async () => {
    await render(example)
    await typeQuery(act)
    expectPopup(classNames)
  })

  it('inserts the highlighted person on Enter', async () => {
    await render(example)
    await typeQuery(act)
    await expectEnterInserts(act)
  })
})
