import '@angular/compiler'
import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, describe, it, vi } from 'vitest'
import {
  PromptInput,
  PromptInputInput,
  PromptInputSubmit,
} from '../../angular/prompt-input/prompt-input.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'
import { expectComposer, expectSubmits, label, typeMessage } from '../prompt-input-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [PromptInput, PromptInputInput, PromptInputSubmit]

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
  await flush()
}

// The host class holds `submitAction`, which a template binds by name.
let hosts = 0

async function mount(submitAction: () => Promise<void>) {
  const host = Component({
    selector: `ui-host-prompt-input-${(hosts += 1)}`,
    imports: parts as Type<unknown>[],
    template: `<form uiPromptInput [submitAction]="submitAction">
  <textarea uiPromptInputInput aria-label="${label}"></textarea>
  <button uiPromptInputSubmit></button>
</form>`,
  })(
    class {
      submitAction = submitAction
    },
  ) as Type<object>
  await render(host)
  await flush()
}

describe('PromptInput', () => {
  it('renders the empty composer with a submit that is aria-disabled, not disabled', async () => {
    await mount(async () => {})
    expectComposer(classNames)
  })

  it('sends the typed message to submitAction on the submit button and empties the field', async () => {
    const submitAction = vi.fn(async () => {})
    await mount(submitAction)
    await typeMessage(act)
    await expectSubmits(submitAction, act)
  })
})
