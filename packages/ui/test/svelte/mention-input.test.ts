import { afterEach, describe, it } from 'vitest'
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
import MentionInputFixture from './fixtures/MentionInputFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  input: cn(styles.mentionInputInputClassName, 'mt-7'),
  positioner: styles.mentionInputPositionerClassName,
  popup: styles.mentionInputPopupClassName,
  list: styles.mentionInputListClassName,
  item: styles.mentionInputItemClassName,
  empty: styles.mentionInputEmptyClassName,
}

const props = { label, listLabel, people }

describe('MentionInput', () => {
  it('renders the textarea field with no popup', async () => {
    await mount(MentionInputFixture, props)
    expectField(classNames)
  })

  it('opens the popup at "@al" with the matching people, the first highlighted', async () => {
    await mount(MentionInputFixture, props)
    await typeQuery(interact)
    expectPopup(classNames)
  })

  it('inserts the highlighted person on Enter', async () => {
    await mount(MentionInputFixture, props)
    await typeQuery(interact)
    await expectEnterInserts(interact)
  })
})
