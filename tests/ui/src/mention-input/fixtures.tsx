import * as React from 'react'
import * as MentionInputModule from '@base-ui/react/mention-input'
import { Field } from '@base-ui/react/field'
import { onTestFinished, vi } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { renderedAttributeNames } from '../neutral/hydration'

/**
 * Shared by the Mention Input suite. Upstream has no mention input: decision 66
 * (`docs/design/log/mention-input.md`: the 67 rows, the defaults, the API and the neutral suite
 * plan) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `MentionInput`, and the suite skips (`ported`) instead of failing to link.
 *
 * Text reaches the field as a browser delivers it: the value and the caret are written, then an
 * `input` event with the `inputType` under test is dispatched (`type`, `edit`, `deleteBackward`),
 * so jsdom and every engine see the same events. A caret move is `setSelectionRange` and a
 * `selectionchange` dispatched at the field (it bubbles to the document, as the Selection API
 * fires it for a text control). Only the Chromium groups type with the real keyboard.
 *
 * Elements are found by `data-testid`: `wrapper` (the Root's parent; the status region is its last
 * element child), `input`, `positioner`, `popup`, `list` (named "People"), `item-<id>`, `empty`.
 */
export const MentionInput = (MentionInputModule as any).MentionInput
export const ported = MentionInput != null

export interface Entry {
  id: string
  label: string
  disabled?: boolean
  emoji?: string
}

/** Alice, Alan, Bob, Carol (disabled), Dave. "al" matches Alice and Alan. */
export const PEOPLE: Entry[] = [
  { id: 'alice', label: 'Alice' },
  { id: 'alan', label: 'Alan' },
  { id: 'bob', label: 'Bob' },
  { id: 'carol', label: 'Carol', disabled: true },
  { id: 'dave', label: 'Dave' },
]

export const TAGS: Entry[] = [
  { id: 'good-first', label: 'good first issue' },
  { id: 'good-second', label: 'good second' },
  { id: 'bug', label: 'bug' },
]

export const EMOJI: Entry[] = [
  { id: 'smile', label: 'smile', emoji: '😄' },
  { id: 'smirk', label: 'smirk', emoji: '😏' },
]

export const COMMANDS: Entry[] = [
  { id: 'shrug', label: 'shrug' },
  { id: 'me', label: 'me' },
]

const ITEMS_BY_TRIGGER: Record<string, Entry[]> = {
  '@': PEOPLE,
  '#': TAGS,
  ':': EMOJI,
  '/': COMMANDS,
}

/** `@` people, `#` tags with spaces, `:` emoji, `/` commands at the start of a line. */
export const TRIGGERS = [
  '@',
  { char: '#', allowSpaces: true },
  ':',
  { char: '/', startOfLine: true },
] as const

export interface BasicProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  listProps?: Record<string, any>
  popupProps?: Record<string, any>
  positionerProps?: Record<string, any>
  /** An Empty "No people found" before the List. */
  empty?: boolean
  /** Rendered in the Popup before the List. */
  popupChildren?: any
  /** No Input at all (a dev check). */
  noInput?: boolean
  /** A second Input `input-2` (a dev check). */
  secondInput?: boolean
  /** No `aria-label` on the Input (a Field labels it, or a dev check). */
  noLabel?: boolean
}

/**
 * The comment field: a Before button, the Root in `wrapper` with the textarea "Comment" and the
 * People popup, an After button and a non-focusable `outside` block.
 */
export function Basic(props: BasicProps) {
  const { rootProps = {}, inputProps = {} } = props
  const label = props.noLabel ? {} : { 'aria-label': 'Comment' }
  return (
    <div data-testid="container">
      <button type="button">Before</button>
      <div data-testid="wrapper">
        <MentionInput.Root items={PEOPLE} {...rootProps}>
          {props.noInput ? null : (
            <MentionInput.Input data-testid="input" {...label} {...inputProps} />
          )}
          {props.secondInput ? (
            <MentionInput.Input data-testid="input-2" aria-label="Second" />
          ) : null}
          <MentionInput.Portal>
            <MentionInput.Positioner data-testid="positioner" {...props.positionerProps}>
              <MentionInput.Popup data-testid="popup" {...props.popupProps}>
                {props.popupChildren}
                {props.empty ? (
                  <MentionInput.Empty data-testid="empty">No people found</MentionInput.Empty>
                ) : null}
                <MentionInput.List data-testid="list" aria-label="People" {...props.listProps}>
                  {(item: Entry) => (
                    <MentionInput.Item
                      key={item.id}
                      value={item}
                      disabled={item.disabled}
                      data-testid={`item-${item.id}`}
                    >
                      {item.label}
                    </MentionInput.Item>
                  )}
                </MentionInput.List>
              </MentionInput.Popup>
            </MentionInput.Positioner>
          </MentionInput.Portal>
        </MentionInput.Root>
      </div>
      <button type="button">After</button>
      <div data-testid="outside">Outside</div>
    </div>
  )
}

/**
 * Four triggers on one popup; the app passes the active trigger's items, an empty `insertSuffix`
 * for emoji and an `itemToInsertText` that inserts the emoji itself.
 */
export function Triggers(props: BasicProps) {
  const { rootProps = {} } = props
  const [active, setActive] = React.useState('@')
  return (
    <Basic
      {...props}
      rootProps={{
        trigger: TRIGGERS,
        items: ITEMS_BY_TRIGGER[active],
        insertSuffix: active === ':' ? '' : ' ',
        itemToInsertText: (item: Entry, trigger: string) =>
          trigger === ':' ? item.emoji : `${trigger}${item.label}`,
        ...rootProps,
        onQueryChange: (query: any, eventDetails: any) => {
          rootProps.onQueryChange?.(query, eventDetails)
          if (query) {
            setActive(query.trigger)
          }
        },
      }}
    />
  )
}

/** The app holds the text; a Clear button outside the Root empties it. */
export function Controlled(props: BasicProps & { initial?: string }) {
  const { rootProps = {} } = props
  const [value, setValue] = React.useState(props.initial ?? '')
  return (
    <div>
      <Basic
        {...props}
        rootProps={{
          ...rootProps,
          value,
          onValueChange: (next: string, eventDetails: any) => {
            rootProps.onValueChange?.(next, eventDetails)
            setValue(next)
          },
        }}
      />
      <button type="button" onClick={() => setValue('')}>
        Clear
      </button>
    </div>
  )
}

const preventSubmit = (event: Event) => event.preventDefault()

/** A single-line `input` named `comment` in a form with a Send button. */
export function SingleLine(props: BasicProps & { onSubmit?: (event: Event) => void }) {
  return (
    <form data-testid="form" onSubmit={props.onSubmit ?? preventSubmit}>
      <Basic
        {...props}
        rootProps={{ name: 'comment', ...props.rootProps }}
        inputProps={{ render: <input />, ...props.inputProps }}
      />
      <button type="submit">Send</button>
    </form>
  )
}

/** The field in `Field.Root` with the label "Comment", named `comment`, in a form with Reset. */
export function InField(props: BasicProps & { fieldProps?: Record<string, any> }) {
  return (
    <form data-testid="form" onSubmit={preventSubmit}>
      <Field.Root data-testid="field" {...props.fieldProps}>
        <Field.Label data-testid="label">Comment</Field.Label>
        <Basic {...props} noLabel rootProps={{ name: 'comment', ...props.rootProps }} />
      </Field.Root>
      <button type="reset">Reset</button>
      <button type="submit">Send</button>
    </form>
  )
}

/**
 * Server-filtered people: `filter={null}`, and the items arrive 100 ms after each
 * `onQueryChange`, with "Loading" in the Popup meanwhile.
 */
export function Async(props: BasicProps) {
  const { rootProps = {} } = props
  const [items, setItems] = React.useState<Entry[]>([])
  const [loading, setLoading] = React.useState(false)
  return (
    <Basic
      {...props}
      popupChildren={loading ? <div data-testid="loading">Loading</div> : null}
      rootProps={{
        filter: null,
        ...rootProps,
        items,
        onQueryChange: (query: any, eventDetails: any) => {
          rootProps.onQueryChange?.(query, eventDetails)
          if (query == null) {
            return
          }
          setLoading(true)
          setTimeout(() => {
            setItems(
              PEOPLE.filter((person) =>
                person.label.toLowerCase().includes(query.text.toLowerCase()),
              ),
            )
            setLoading(false)
          }, 100)
        },
      }}
    />
  )
}

/** What the server renders: the field holding "Hi @al". */
export function Server(props: BasicProps) {
  return <Basic {...props} rootProps={{ defaultValue: 'Hi @al', ...props.rootProps }} />
}

// ---------------------------------------------------------------------------------------------
// Queries

export const input = (suffix = '') =>
  screen.getByTestId(`input${suffix}`) as HTMLTextAreaElement & HTMLInputElement
export const wrapper = () => screen.getByTestId('wrapper')
/** The status region: the last element the Root renders. */
export const region = () => wrapper().lastElementChild as HTMLElement
export const announced = () => (region().textContent ?? '').replace(/⁠/g, '')
export const positioner = () => screen.getByTestId('positioner')
export const popup = () => screen.getByTestId('popup')
export const listbox = () => screen.getByRole('listbox')
export const queryListbox = () => screen.queryByRole('listbox')
export const item = (id: string) => screen.getByTestId(`item-${id}`)
/** The rendered options' texts, in order. */
export const options = () => screen.queryAllByRole('option').map((element) => element.textContent)
/** The texts of the options with `data-highlighted`. */
export const highlighted = () =>
  screen
    .queryAllByRole('option')
    .filter((element) => element.hasAttribute('data-highlighted'))
    .map((element) => element.textContent)
/** The popup is open: the Input has `data-popup-open` (row 51). */
export const isOpen = () => input().hasAttribute('data-popup-open')
export const button = (name: string) => screen.getByRole('button', { name })

export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1]?.reason)
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const lastCall = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.at(-1)!

// ---------------------------------------------------------------------------------------------
// Input

/** Lets the framework's update run. */
export async function settle() {
  await act(async () => {
    for (let index = 0; index < 20; index += 1) {
      await Promise.resolve()
    }
  })
}

/** Two animation frames, for what a popup does after it closes (its unmount). */
export async function frames() {
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })
  })
  await settle()
}

export async function focus(element: HTMLElement = input()) {
  await act(async () => {
    element.focus()
  })
  await settle()
}

function writeValue(target: HTMLTextAreaElement | HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), 'value')!.set!
  setter.call(target, value)
}

function dispatchInput(
  target: HTMLElement,
  inputType: string | null,
  data: string | null,
  isComposing = false,
) {
  target.dispatchEvent(
    inputType == null
      ? new Event('input', { bubbles: true })
      : new InputEvent('input', { bubbles: true, inputType, data, isComposing }),
  )
}

/**
 * Types `text` at the caret one key at a time: keydown, then (when not prevented) the character
 * written and an `insertText` input event (`\n` is Enter and `insertLineBreak`), then keyup.
 */
export async function type(text: string, target = input()) {
  for (const char of Array.from(text)) {
    const key = char === '\n' ? 'Enter' : char
    let allowed = true
    await act(async () => {
      allowed = await fireEvent.keyDown(target, { key })
    })
    if (allowed) {
      await act(async () => {
        const start = target.selectionStart ?? target.value.length
        const end = target.selectionEnd ?? target.value.length
        writeValue(target, target.value.slice(0, start) + char + target.value.slice(end))
        target.setSelectionRange(start + char.length, start + char.length)
        dispatchInput(
          target,
          char === '\n' ? 'insertLineBreak' : 'insertText',
          char === '\n' ? null : char,
        )
      })
    }
    await act(async () => {
      await fireEvent.keyUp(target, { key })
    })
    await settle()
  }
}

/**
 * The field's text becomes `value` with the caret at `caret` (default its end), then one `input`
 * event of `inputType` (`null`: a plain `Event`, no `inputType`).
 */
export async function edit(
  value: string,
  init: {
    caret?: number
    inputType?: string | null
    data?: string | null
    isComposing?: boolean
  } = {},
) {
  const target = input()
  const { caret = value.length, inputType = 'insertText', data = null } = init
  await act(async () => {
    writeValue(target, value)
    target.setSelectionRange(caret, caret)
    dispatchInput(target, inputType, data, init.isComposing)
  })
  await settle()
}

/** Backspace: keydown, then (when not prevented) the character before the caret removed. */
export async function deleteBackward(target = input()) {
  let allowed = true
  await act(async () => {
    allowed = await fireEvent.keyDown(target, { key: 'Backspace' })
  })
  if (allowed) {
    await act(async () => {
      const start = target.selectionStart ?? target.value.length
      writeValue(target, target.value.slice(0, start - 1) + target.value.slice(start))
      target.setSelectionRange(start - 1, start - 1)
      dispatchInput(target, 'deleteContentBackward', null)
    })
  }
  await act(async () => {
    await fireEvent.keyUp(target, { key: 'Backspace' })
  })
  await settle()
}

/** Moves the caret (or selects `start` to `end`) and reports the `selectionchange`. */
export async function moveCaret(start: number, end = start, target = input()) {
  await act(async () => {
    target.setSelectionRange(start, end)
    target.dispatchEvent(new Event('selectionchange', { bubbles: true }))
  })
  await settle()
}

/** Places the caret at the end of the field's text, as a click there would. */
export async function caretAtEnd(target = input()) {
  await moveCaret(target.value.length, target.value.length, target)
}

/** A `keydown` (and its `keyup`) at `target`; returns whether the keydown was not prevented. */
export async function pressKey(key: string, init: Record<string, unknown> = {}, target = input()) {
  let notPrevented = true
  await act(async () => {
    notPrevented = await fireEvent.keyDown(target, { key, ...init })
  })
  await act(async () => {
    await fireEvent.keyUp(target, { key, ...init })
  })
  await settle()
  return notPrevented
}

export async function compositionStart(target = input()) {
  await act(async () => {
    await fireEvent.compositionStart(target, { data: '' })
  })
  await settle()
}

export async function compositionEnd(data: string, target = input()) {
  await act(async () => {
    await fireEvent.compositionEnd(target, { data })
  })
  await settle()
}

/** Advances the fake timers and lets the framework update. */
export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
  await settle()
}

/**
 * Records the messages written into `element`: the text each mutation adds, without the repeat
 * marker. The same text written again is a second message.
 */
export function watchRegion(element: HTMLElement) {
  const messages: string[] = []
  const collect = (records: MutationRecord[]) => {
    for (const record of records) {
      const text =
        record.type === 'characterData'
          ? (record.target.textContent ?? '')
          : Array.from(record.addedNodes)
              .map((node) => node.textContent ?? '')
              .join('')
      if (text.replace(/⁠/g, '') !== '') {
        messages.push(text.replace(/⁠/g, ''))
      }
    }
  }
  const observer = new MutationObserver(collect)
  observer.observe(element, { childList: true, characterData: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return () => {
    collect(observer.takeRecords())
    return messages.slice()
  }
}

/** The `inputType` of every `input` event the field receives from now on (`null`: none). */
export function watchInputTypes(target: HTMLElement = input()) {
  const types: Array<string | null> = []
  const listener = (event: Event) => {
    types.push((event as InputEvent).inputType ?? null)
  }
  target.addEventListener('input', listener, true)
  onTestFinished(() => target.removeEventListener('input', listener, true))
  return () => types.slice()
}

export interface ExecCommandCall {
  command: string
  showUI: boolean | undefined
  value: string | undefined
  selectionStart: number | null
  selectionEnd: number | null
  activeElement: Element | null
}

/**
 * Replaces `document.execCommand` for one test. `'insert'`: it records the call and inserts the
 * text at the selection as the browser does (in a browser, the browser's own command; in jsdom,
 * which has none, the text replaced and an `insertText` input event), returning `true`. `'false'`:
 * it records the call and returns `false` (a browser that does not support it). `'absent'`: there
 * is no `execCommand`.
 */
export function stubExecCommand(mode: 'insert' | 'false' | 'absent') {
  const calls: ExecCommandCall[] = []
  const native = (document as any).execCommand as Document['execCommand'] | undefined
  const stub =
    mode === 'absent'
      ? undefined
      : (command: string, showUI?: boolean, value?: string) => {
          const active = document.activeElement as HTMLTextAreaElement | null
          calls.push({
            command,
            showUI,
            value,
            selectionStart: active?.selectionStart ?? null,
            selectionEnd: active?.selectionEnd ?? null,
            activeElement: active,
          })
          if (mode === 'false') {
            return false
          }
          if (typeof native === 'function') {
            return native.call(document, command, showUI, value)
          }
          if (command !== 'insertText' || active == null) {
            return false
          }
          const start = active.selectionStart ?? active.value.length
          const end = active.selectionEnd ?? active.value.length
          writeValue(active, active.value.slice(0, start) + (value ?? '') + active.value.slice(end))
          const caret = start + (value ?? '').length
          active.setSelectionRange(caret, caret)
          dispatchInput(active, 'insertText', value ?? '')
          return true
        }
  Object.defineProperty(document, 'execCommand', {
    configurable: true,
    writable: true,
    value: stub,
  })
  onTestFinished(() => {
    delete (document as any).execCommand
  })
  return calls
}
