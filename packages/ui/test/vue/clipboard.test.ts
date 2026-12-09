import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
import {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
} from '../../vue/clipboard'
import {
  button,
  expectClipboard,
  expectPressCopies,
  link,
  stubClipboard,
} from '../clipboard-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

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

const example = () =>
  h(Clipboard, { class: 'mt-7', value: link }, () => [
    h(ClipboardLabel, null, () => 'Share link'),
    h(ClipboardInput),
    h(ClipboardTrigger, null, () => h(ClipboardIndicator)),
  ])

describe('Clipboard', () => {
  it("renders the Label over the read-only Input and the outline icon Trigger with lucide's icons", async () => {
    await render(example)
    expectClipboard(classNames, iconClassNames)
  })

  it('copies the value on a press and marks the parts copied', async () => {
    await render(example)
    await expectPressCopies(stubClipboard())
  })
})
