import '@angular/compiler'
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
} from '../../angular/mention-input/mention-input.ts'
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
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  MentionInput,
  MentionInputCollection,
  MentionInputEmpty,
  MentionInputInput,
  MentionInputItem,
  MentionInputList,
  MentionInputPopup,
  MentionInputPortal,
  MentionInputPositioner,
]

const classNames = {
  input: cn(styles.mentionInputInputClassName, 'mt-7'),
  positioner: styles.mentionInputPositionerClassName,
  popup: styles.mentionInputPopupClassName,
  list: styles.mentionInputListClassName,
  item: styles.mentionInputItemClassName,
  empty: styles.mentionInputEmptyClassName,
}

// A bound class (`[class]`) goes to the `class` input; Angular writes a static one itself.
const template = `<ng-container uiMentionInput [items]="${JSON.stringify(people).replaceAll('"', "'")}">
  <textarea uiMentionInputInput aria-label="${label}" [class]="'mt-7'"></textarea>
  <ng-template uiMentionInputPortal>
    <div uiMentionInputPositioner>
      <div uiMentionInputPopup>
        <div uiMentionInputEmpty>No one found.</div>
        <div uiMentionInputList aria-label="${listLabel}">
          <ng-template uiMentionInputCollection let-person>
            <div uiMentionInputItem [value]="person">{{ person }}</div>
          </ng-template>
        </div>
      </div>
    </div>
  </ng-template>
</ng-container>`

async function act(action: () => void) {
  action()
  await flush()
}

describe('MentionInput', () => {
  it('renders the textarea field with no popup', async () => {
    await renderTemplate(parts, template)
    await flush()
    expectField(classNames)
  })

  it('opens the popup at "@al" with the matching people, the first highlighted', async () => {
    await renderTemplate(parts, template)
    await flush()
    await typeQuery(act)
    expectPopup(classNames)
  })

  it('inserts the highlighted person on Enter', async () => {
    await renderTemplate(parts, template)
    await flush()
    await typeQuery(act)
    await expectEnterInserts(act)
  })
})
