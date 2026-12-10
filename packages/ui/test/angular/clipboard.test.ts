// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
  ClipboardValue,
} from '../../angular/clipboard/clipboard.ts'
import * as styles from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'
import {
  button,
  expectClipboard,
  expectPressCopies,
  link,
  stubClipboard,
} from '../clipboard-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Clipboard,
  ClipboardLabel,
  ClipboardInput,
  ClipboardValue,
  ClipboardTrigger,
  ClipboardIndicator,
]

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

const template = `<div uiClipboard value="${link}" [class]="'mt-7'">
  <label uiClipboardLabel>Share link</label>
  <input uiClipboardInput />
  <button uiClipboardTrigger><span uiClipboardIndicator></span></button>
</div>`

async function press(action: () => void) {
  action()
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

describe('Clipboard', () => {
  it("renders the Label over the read-only Input and the outline icon Trigger with lucide's icons", async () => {
    await renderTemplate(parts, template)
    expectClipboard(classNames, iconClassNames)
  })

  it('copies the value on a press and marks the parts copied', async () => {
    await renderTemplate(parts, template)
    await expectPressCopies(stubClipboard(), press)
  })
})
