import { afterEach, describe, it, vi } from 'vitest'
import { PromptInput, PromptInputInput, PromptInputSubmit } from '../../solid/prompt-input.tsx'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'
import { expectComposer, expectSubmits, label, typeMessage } from '../prompt-input-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.promptInputClassName),
  input: cn(styles.promptInputInputClassName),
  submit: cn(
    buttonVariants({ variant: 'default', size: 'icon' }),
    styles.promptInputSubmitClassName,
  ),
}

function Example(props: { submitAction: () => Promise<void> }) {
  return (
    <PromptInput submitAction={props.submitAction}>
      <PromptInputInput aria-label={label} />
      <PromptInputSubmit />
    </PromptInput>
  )
}

describe('PromptInput', () => {
  it('renders the empty composer with a submit that is aria-disabled, not disabled', async () => {
    await render(() => <Example submitAction={async () => {}} />)
    expectComposer(classNames)
  })

  it('sends the typed message to submitAction on the submit button and empties the field', async () => {
    const submitAction = vi.fn(async () => {})
    await render(() => <Example submitAction={submitAction} />)
    await typeMessage(interact)
    await expectSubmits(submitAction, interact)
  })
})
