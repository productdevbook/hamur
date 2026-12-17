import { h, nextTick } from 'vue'
import { afterEach, describe, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'
import { PromptInput, PromptInputInput, PromptInputSubmit } from '../../vue/prompt-input'
import { expectComposer, expectSubmits, label, typeMessage } from '../prompt-input-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.promptInputClassName),
  input: cn(styles.promptInputInputClassName),
  submit: cn(
    buttonVariants({ variant: 'default', size: 'icon' }),
    styles.promptInputSubmitClassName,
  ),
}

async function act(action: () => void) {
  action()
  await nextTick()
}

const example = (submitAction: () => Promise<void>) => () =>
  h(PromptInput, { submitAction }, () => [
    h(PromptInputInput, { 'aria-label': label }),
    h(PromptInputSubmit),
  ])

describe('PromptInput', () => {
  it('renders the empty composer with a submit that is aria-disabled, not disabled', async () => {
    await render(example(async () => {}))
    expectComposer(classNames)
  })

  it('sends the typed message to submitAction on the submit button and empties the field', async () => {
    const submitAction = vi.fn(async () => {})
    await render(example(submitAction))
    await typeMessage(act)
    await expectSubmits(submitAction, act)
  })
})
