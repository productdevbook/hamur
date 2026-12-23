import * as React from 'react'
import { InlineCompletion } from '@base-ui/react/inline-completion'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { tick } from '../neutral/timing'

export const SUGGESTION = ' world'
export const KEY_HINT = 'Suggestions may appear. Tab accepts.'

export interface CompletionProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  ghostProps?: Record<string, any>
  acceptProps?: Record<string, any>
  fieldKey?: string
}

export function Completion(props: CompletionProps) {
  const { rootProps = {}, inputProps = {}, ghostProps = {}, acceptProps = {} } = props
  return (
    <div>
      <InlineCompletion.Root data-testid="root" {...rootProps}>
        <InlineCompletion.Input
          key={props.fieldKey}
          aria-label="Reply"
          data-testid="input"
          {...inputProps}
        />
        <InlineCompletion.Ghost data-testid="ghost" {...ghostProps} />
        <InlineCompletion.Accept data-testid="accept" {...acceptProps} />
      </InlineCompletion.Root>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export const byId = (id: string) => screen.getByTestId(id)
export const input = () => byId('input') as HTMLTextAreaElement
export const root = () => byId('root')
export const ghost = () => byId('ghost')
export const accept = () => byId('accept') as HTMLButtonElement
export const status = () => root().querySelector<HTMLElement>('[role="status"]')!
export const marked = () => root().hasAttribute('data-suggestion')

export const descriptions = (element: Element) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => element.ownerDocument.getElementById(id)?.textContent)

export interface Request {
  value: string
  signal: AbortSignal
  resolve(text: string): void
  reject(error: Error): void
}

export function requests() {
  const calls: Request[] = []
  const suggestionAction = ({ value }: { value: string }, { signal }: { signal: AbortSignal }) =>
    new Promise<string>((resolve, reject) => {
      calls.push({ value, signal, resolve, reject })
    })
  return { calls, suggestionAction }
}

/** The value as an edit leaves it: the new text, the caret, then an `input` of `inputType`. */
export async function edit(
  value: string,
  inputType: string | undefined = 'insertText',
  caret = value.length,
) {
  const element = input()
  const prototype = Object.getPrototypeOf(element) as object
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')!.set!
  await act(async () => {
    element.focus()
    setter.call(element, value)
    element.setSelectionRange(caret, caret)
    element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }))
  })
}

export const type = (text: string) => edit(input().value + text)

export async function suggest(text = 'hello') {
  await edit(text)
  await tick(300)
}

/** A key pressed in the field; returns whether the default was kept. */
export async function key(name: string, init: Record<string, unknown> = {}) {
  let kept = true
  await act(async () => {
    kept = fireEvent.keyDown(input(), { key: name, ...init })
  })
  return kept
}

export async function moveCaret(position: number) {
  await act(async () => {
    input().setSelectionRange(position, position)
    input().ownerDocument.dispatchEvent(new Event('selectionchange'))
  })
  await tick(0)
}

export async function compose(name: 'compositionstart' | 'compositionend') {
  await act(async () => {
    input().dispatchEvent(new CompositionEvent(name, { bubbles: true }))
  })
}

export const wordKey = () =>
  /Mac|iP/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true }
