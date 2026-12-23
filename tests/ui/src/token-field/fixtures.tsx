import * as React from 'react'
import * as TokenFieldModule from '@base-ui/react/token-field'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { onTestFinished } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { renderedAttributeNames } from '../neutral/hydration'

/**
 * Shared by the Token Field suite. The module is read through its namespace: an adapter without the
 * port gets the unported stub, which has no `TokenField`, and the suite skips (`ported`).
 *
 * The field is an editing host, so text reaches it as a browser delivers it: `beforeinput`, then,
 * unless it was prevented, the text node changed at the caret and an `input` event. jsdom and every
 * engine see the same events; only the real-keyboard and IME groups type with the browser.
 */
export const TokenField = (TokenFieldModule as any).TokenField
export const ported = TokenField != null

export interface Person {
  id: string
  label: string
  disabled?: boolean
}

export const PEOPLE: Person[] = [
  { id: 'alice', label: 'Alice' },
  { id: 'alan', label: 'Alan' },
  { id: 'bob', label: 'Bob' },
  { id: 'carol', label: 'Carol', disabled: true },
  { id: 'dave', label: 'Dave' },
]

export const text = (value: string) => ({ type: 'text' as const, text: value })
export const ann = { type: 'token' as const, text: 'Ann', kind: 'person', value: 'ann' }
export const ben = { type: 'token' as const, text: 'Ben', kind: 'person', value: 'ben' }

export const CLIPBOARD = 'application/x-hamur-token-field'

export interface BasicProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  noInput?: boolean
  noLabel?: boolean
}

export function Basic(props: BasicProps) {
  const { rootProps = {}, inputProps = {} } = props
  const label = props.noLabel ? {} : { 'aria-label': 'Message' }
  return (
    <div>
      <button type="button">Before</button>
      <div data-testid="wrapper">
        <TokenField.Root {...rootProps}>
          {props.noInput ? null : (
            <TokenField.Input data-testid="input" {...label} {...inputProps} />
          )}
          <TokenField.Portal>
            <TokenField.Positioner data-testid="positioner">
              <TokenField.Popup data-testid="popup">
                <TokenField.Empty data-testid="empty">No people found</TokenField.Empty>
                <TokenField.List aria-label="People">
                  {(person: Person) => (
                    <TokenField.Item
                      key={person.id}
                      value={person}
                      disabled={person.disabled}
                      data-testid={`item-${person.id}`}
                    >
                      {person.label}
                    </TokenField.Item>
                  )}
                </TokenField.List>
              </TokenField.Popup>
            </TokenField.Positioner>
          </TokenField.Portal>
        </TokenField.Root>
      </div>
      <button type="button">After</button>
    </div>
  )
}

/** The field with the people suggestions. */
export function People(props: BasicProps) {
  return <Basic {...props} rootProps={{ items: PEOPLE, ...props.rootProps }} />
}

/**
 * The app holds the value. `accept={false}` reports a change and keeps the old value; "Replace"
 * writes a value of the app's own.
 */
export function Controlled(props: BasicProps & { initial?: unknown[]; accept?: boolean }) {
  const { rootProps = {}, accept = true } = props
  const [value, setValue] = React.useState<any>(props.initial ?? [])
  return (
    <div>
      <Basic
        {...props}
        rootProps={{
          ...rootProps,
          value,
          onValueChange: (next: unknown, details: unknown) => {
            rootProps.onValueChange?.(next, details)
            if (accept) {
              setValue(next)
            }
          },
        }}
      />
      <button type="button" onClick={() => setValue([text('new '), ben])}>
        Replace
      </button>
      <output data-testid="value">{JSON.stringify(value)}</output>
    </div>
  )
}

const preventSubmit = (event: Event) => event.preventDefault()

/** The field named `message` in a form with Reset and Send. */
export function InForm(props: BasicProps & { onSubmit?: (event: any) => void }) {
  return (
    <form data-testid="form" onSubmit={props.onSubmit ?? preventSubmit}>
      <Basic {...props} rootProps={{ name: 'message', ...props.rootProps }} />
      <button type="reset">Reset</button>
      <button type="submit">Send</button>
    </form>
  )
}

export function InField(props: BasicProps) {
  return (
    <Form data-testid="form" onSubmit={preventSubmit}>
      <Field.Root data-testid="field">
        <Field.Label nativeLabel={false} render={<div />}>
          Message
        </Field.Label>
        <Basic {...props} noLabel rootProps={{ name: 'message', ...props.rootProps }} />
        <Field.Error data-testid="error" match="valueMissing">
          Write a message
        </Field.Error>
      </Field.Root>
      <button type="reset">Reset</button>
      <button type="submit">Send</button>
    </Form>
  )
}

export const SERVER_VALUE = [text('Ask '), ann, text(' <b>now</b>')]

export function Server() {
  return <InForm rootProps={{ defaultValue: SERVER_VALUE }} />
}

export const input = () => screen.getByTestId('input') as HTMLElement
export const wrapper = () => screen.getByTestId('wrapper')
export const hidden = () => wrapper().querySelector('textarea') as HTMLTextAreaElement
const clean = (value: string | null) => (value ?? '').replace(/[\u200b\u2060]/g, '')
/** The visible content of the field, without the caret guards. */
export const shown = () => clean(input().textContent)
export const tokens = () => Array.from(input().querySelectorAll<HTMLElement>('[data-token]'))
export const announced = () => clean(wrapper().querySelector('[role="status"]')!.textContent)
export const tokenAnnounced = () =>
  clean(wrapper().querySelector('[aria-live="assertive"]')!.textContent)
export const options = () => screen.queryAllByRole('option').map((element) => element.textContent)
export const highlighted = () =>
  screen
    .queryAllByRole('option')
    .filter((element) => element.hasAttribute('data-highlighted'))
    .map((element) => element.textContent)
export const item = (id: string) => screen.getByTestId(`item-${id}`)
export const isOpen = () => input().hasAttribute('data-popup-open')
export const button = (name: string) => screen.getByRole('button', { name })
export const lastValue = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.at(-1)?.[0]
export const lastReason = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.at(-1)?.[1]?.reason

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 20; index += 1) {
      await Promise.resolve()
    }
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, milliseconds))
  })
  await settle()
}

export async function focus() {
  await act(async () => {
    input().focus()
  })
  await settle()
}

/** The DOM point of a value position: a token counts one, a guard counts nothing. */
function pointAt(position: number): [Node, number] {
  const host = input()
  let at = 0
  const children = Array.from(host.childNodes)
  for (const [index, child] of children.entries()) {
    if (child.nodeType === 8) {
      continue
    }
    if (child.nodeType !== 3) {
      if (at === position) {
        return [host, index]
      }
      at += 1
      continue
    }
    const data = (child as Text).data
    let offset = 0
    while (data[offset] === '\u200b') {
      offset += 1
    }
    const length = data.replace(/\u200b/g, '').length
    if (position <= at + length) {
      return [child, offset + position - at]
    }
    at += length
  }
  return [host, children.length]
}

/** Focuses the field and puts the caret at a value position, or selects to a second one. */
export async function caret(anchor: number, to = anchor) {
  await focus()
  await act(async () => {
    document.getSelection()!.setBaseAndExtent(...pointAt(anchor), ...pointAt(to))
    document.dispatchEvent(new Event('selectionchange'))
  })
  await settle()
}

async function send(type: string, init: Record<string, unknown> = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  for (const [name, value] of Object.entries(init)) {
    Object.defineProperty(event, name, { configurable: true, value })
  }
  await act(async () => {
    input().dispatchEvent(event)
  })
  await settle()
  return event
}

export class Data {
  files: unknown[] = []
  dropEffect = 'move'
  private readonly data = new Map<string, string>()
  constructor(entries: Record<string, string> = {}) {
    for (const [type, value] of Object.entries(entries)) {
      this.data.set(type, value)
    }
  }
  getData = (type: string) => this.data.get(type) ?? ''
  setData = (type: string, value: string) => void this.data.set(type, value)
}

export const clipboard = (type: 'copy' | 'cut' | 'paste', data: Data) =>
  send(type, { clipboardData: data })
export const drag = (type: 'dragstart' | 'dragend' | 'drop', data: Data) =>
  send(type, { dataTransfer: data, clientX: 0, clientY: 0 })

export async function beforeInput(inputType: string, data: string | null = null) {
  const event = new InputEvent('beforeinput', {
    bubbles: true,
    cancelable: true,
    inputType,
    data,
  })
  await act(async () => {
    input().dispatchEvent(event)
  })
  await settle()
  return !event.defaultPrevented
}

async function inputEvent(inputType: string, data: string | null, isComposing = false) {
  await act(async () => {
    input().dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data, isComposing }))
  })
  await settle()
}

async function key(type: 'keyDown' | 'keyUp', init: Record<string, unknown>) {
  let allowed = true
  await act(async () => {
    allowed = await fireEvent[type](input(), init)
  })
  await settle()
  return allowed
}

/** A `keydown` and `keyup`; returns whether the keydown was not prevented. */
export async function press(name: string, init: Record<string, unknown> = {}) {
  const allowed = await key('keyDown', { key: name, ...init })
  await key('keyUp', { key: name, ...init })
  return allowed
}

/** What the browser does to the text node at the caret. */
function writeAtCaret(data: string) {
  const selection = document.getSelection()!
  const range = selection.getRangeAt(0)
  range.deleteContents()
  let node = range.startContainer as Text
  let offset = range.startOffset
  if (node.nodeType !== 3) {
    node = document.createTextNode('')
    range.insertNode(node)
    offset = 0
  }
  node.insertData(offset, data)
  selection.collapse(node, offset + data.length)
}

/** Types one key at a time; `\n` is Enter. */
export async function type(value: string) {
  for (const char of Array.from(value)) {
    const name = char === '\n' ? 'Enter' : char
    if (await key('keyDown', { key: name })) {
      const inputType = char === '\n' ? 'insertParagraph' : 'insertText'
      const data = char === '\n' ? null : char
      if (await beforeInput(inputType, data)) {
        await act(async () => writeAtCaret(char))
        await inputEvent(inputType, data)
      }
    }
    await key('keyUp', { key: name })
  }
}

export async function enter(init: Record<string, unknown> = {}) {
  if (await key('keyDown', { key: 'Enter', ...init })) {
    await beforeInput('insertParagraph')
  }
  await key('keyUp', { key: 'Enter', ...init })
}

/** Backspace or Delete at the caret. */
export async function erase(name: 'Backspace' | 'Delete' = 'Backspace') {
  if (await key('keyDown', { key: name })) {
    const inputType = name === 'Backspace' ? 'deleteContentBackward' : 'deleteContentForward'
    if (await beforeInput(inputType)) {
      await act(async () => {
        const selection = document.getSelection()!
        if (!selection.isCollapsed) {
          selection.getRangeAt(0).deleteContents()
          return
        }
        const node = selection.focusNode as Text
        const offset = selection.focusOffset - (name === 'Backspace' ? 1 : 0)
        node.deleteData(offset, 1)
        selection.collapse(node, offset)
      })
      await inputEvent(inputType, null)
    }
  }
  await key('keyUp', { key: name })
}

export const undo = () =>
  press('z', /Mac/i.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true })
export const redo = () =>
  press('z', {
    shiftKey: true,
    ...(/Mac/i.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true }),
  })

export async function compositionStart() {
  await act(async () => {
    await fireEvent.compositionStart(input(), { data: '' })
  })
  await settle()
}

/** A composition step: the engine writes the text itself, and no script can cancel it. */
export async function compose(data: string) {
  await act(async () => writeAtCaret(data))
  await inputEvent('insertCompositionText', data, true)
}

export async function compositionEnd(data: string) {
  await act(async () => {
    await fireEvent.compositionEnd(input(), { data })
  })
  await settle()
}

/** `document.caretPositionFromPoint` answers with this value position, for a drop. */
export function stubDropPosition(position: number) {
  Object.defineProperty(document, 'caretPositionFromPoint', {
    configurable: true,
    value: () => {
      const [offsetNode, offset] = pointAt(position)
      return { offsetNode, offset }
    },
  })
  onTestFinished(() => {
    delete (document as any).caretPositionFromPoint
  })
}
