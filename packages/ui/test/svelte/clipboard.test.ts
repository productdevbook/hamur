import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../svelte/button'
import { button, expectClipboard, expectPressCopies, stubClipboard } from '../clipboard-fixture.ts'
import ClipboardFixture from './fixtures/ClipboardFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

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

describe('Clipboard', () => {
  it("renders the Label over the read-only Input and the outline icon Trigger with lucide's icons", async () => {
    await mount(ClipboardFixture, {})
    expectClipboard(classNames, iconClassNames)
  })

  it('copies the value on a press and marks the parts copied', async () => {
    await mount(ClipboardFixture, {})
    await expectPressCopies(stubClipboard(), interact)
  })
})
