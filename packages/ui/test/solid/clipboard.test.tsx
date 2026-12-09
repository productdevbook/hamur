import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
import {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
} from '../../solid/clipboard.tsx'
import * as styles from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'
import {
  button,
  expectClipboard,
  expectPressCopies,
  link,
  stubClipboard,
} from '../clipboard-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.clipboardClassName, 'mt-7'),
  label: styles.clipboardLabelClassName,
  input: styles.clipboardInputClassName,
  trigger: cn(buttonVariants(button), styles.clipboardTriggerClassName),
  indicator: styles.clipboardIndicatorClassName,
}

const iconClassNames = {
  copy: styles.clipboardIndicatorCopyClassName,
  copied: styles.clipboardIndicatorCopiedClassName,
  failed: styles.clipboardIndicatorFailedClassName,
}

function Example() {
  return (
    <Clipboard class="mt-7" value={link}>
      <ClipboardLabel>Share link</ClipboardLabel>
      <ClipboardInput />
      <ClipboardTrigger>
        <ClipboardIndicator />
      </ClipboardTrigger>
    </Clipboard>
  )
}

describe('Clipboard', () => {
  it("renders the Label over the read-only Input and the outline icon Trigger with lucide's icons", async () => {
    await render(() => <Example />)
    expectClipboard(classNames, iconClassNames)
  })

  it('copies the value on a press and marks the parts copied', async () => {
    await render(() => <Example />)
    await expectPressCopies(stubClipboard(), interact)
  })
})
