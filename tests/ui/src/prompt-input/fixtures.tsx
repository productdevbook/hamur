import * as React from 'react'
import { PromptInput } from '@base-ui/react/prompt-input'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the PromptInput suite. Upstream has no PromptInput: the decision at the end of
 * `docs/design/log/prompt-input-research.md` is the spec.
 *
 * `Prompt` renders a Root around an Input and a Submit with no text of its own, then a button
 * after the Root.
 */
export interface PromptProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  submitProps?: Record<string, any>
}

export function Prompt(props: PromptProps) {
  const { rootProps = {}, inputProps = {}, submitProps = {} } = props
  return (
    <div>
      <PromptInput.Root data-testid="root" {...rootProps}>
        <PromptInput.Input aria-label="Message" data-testid="input" {...inputProps} />
        <PromptInput.Submit data-testid="submit" {...submitProps} />
      </PromptInput.Root>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export const byId = (id: string) => screen.getByTestId(id)
export const input = () => byId('input') as HTMLTextAreaElement
export const status = () => byId('root').querySelector<HTMLElement>('[role="status"]')

const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!

/** The value as an edit leaves it: the new text, the caret at its end, then an `input`. */
export async function typeText(element: HTMLTextAreaElement, text: string) {
  await act(async () => {
    element.focus()
    valueSetter.call(element, text)
    element.setSelectionRange(text.length, text.length)
    element.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: null }),
    )
  })
}

/** A key pressed on `target`, focused first; returns whether the default was kept. */
export async function key(target: HTMLElement, name: string, init: Record<string, unknown> = {}) {
  await act(async () => {
    if (target.ownerDocument.activeElement !== target) target.focus()
  })
  let kept = true
  await act(async () => {
    kept = fireEvent.keyDown(target, { key: name, ...init })
  })
  return kept
}

export async function caret(element: HTMLTextAreaElement, position: number) {
  await act(async () => {
    element.setSelectionRange(position, position)
  })
}

export const reasons = (spy: { mock: { calls: unknown[][] } }, index = 1) =>
  spy.mock.calls.map((call) => (call[index] as { reason: string }).reason)
