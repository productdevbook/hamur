import { afterEach, describe, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'
import { expectComposer, expectSubmits, label, typeMessage } from '../prompt-input-fixture.ts'
import PromptInputFixture from './fixtures/PromptInputFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.promptInputClassName),
  input: cn(styles.promptInputInputClassName),
  submit: cn(
    buttonVariants({ variant: 'default', size: 'icon' }),
    styles.promptInputSubmitClassName,
  ),
}

describe('PromptInput', () => {
  it('renders the empty composer with a submit that is aria-disabled, not disabled', async () => {
    await mount(PromptInputFixture, { label, submitAction: async () => {} })
    expectComposer(classNames)
  })

  it('sends the typed message to submitAction on the submit button and empties the field', async () => {
    const submitAction = vi.fn(async () => {})
    await mount(PromptInputFixture, { label, submitAction })
    await typeMessage(interact)
    await expectSubmits(submitAction, interact)
  })
})
