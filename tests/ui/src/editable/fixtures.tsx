import * as React from 'react'
import { Editable } from '@base-ui/react/editable'
import { Field } from '@base-ui/react/field'
import { Dialog } from '@base-ui/react/dialog'
import { DataTable } from '@base-ui/react/data-table'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { typeInOneTask } from '../typing'

export const NAME = 'Jane Doe'
export const LABEL = 'Display name'

export type TriggerName = 'edit' | 'submit' | 'cancel'

export interface ProfileOptions {
  /** A Field.Root `field` with the Field.Label "Display name" around the Root; on by default, its props when an object. Without it the Input is named by `aria-label`. */
  field?: boolean | Record<string, any>
  /** A Field.Description `description` "Shown on your profile." in the Field. */
  description?: boolean
  /** A Field.Error `error` "Pick another name." that always shows. */
  error?: boolean
  /** The triggers rendered (every one with `true`). */
  triggers?: boolean | readonly TriggerName[]
  /** Props of a trigger, by name. */
  triggerProps?: Partial<Record<TriggerName, Record<string, any>>>
  previewProps?: Record<string, any>
  inputProps?: Record<string, any>
  /** The Input renders a `textarea`. */
  textarea?: boolean
  /** A suffix of every `data-testid` (`preview-<id>`), for two Editables on one page. */
  id?: string
}

const listed = (option: boolean | readonly string[] | undefined, value: string) =>
  option === true || (Array.isArray(option) && option.includes(value))

const testId = (part: string, id?: string) => (id ? `${part}-${id}` : part)

/**
 * The display name Editable: Preview, Input and the triggers asked for, in a Field labelled
 * "Display name" unless `field` is `false`. The app holds the value (`value` and `onValueChange`,
 * a canceled change is not kept) unless `uncontrolled` (`defaultValue`); a `value` in `rootProps`
 * is passed as given.
 */
export function Profile(props: {
  rootProps?: Record<string, any>
  options?: ProfileOptions
  initial?: string
  uncontrolled?: boolean
}) {
  const { rootProps = {}, options = {}, initial = NAME, uncontrolled = false } = props
  const [value, setValue] = React.useState(initial)
  const { onValueChange, ...other } = rootProps
  const id = options.id
  const valueProps = uncontrolled ? { defaultValue: initial } : { value }
  const field = options.field ?? true
  const fieldProps = typeof field === 'object' ? field : {}
  const named = field ? {} : { 'aria-label': LABEL }
  const trigger = (name: TriggerName, Part: any) =>
    listed(options.triggers, name) ? (
      <Part data-testid={testId(`${name}-trigger`, id)} {...options.triggerProps?.[name]}>
        {name === 'edit' ? '✎' : null}
        {name === 'submit' ? '✓' : null}
        {name === 'cancel' ? '×' : null}
      </Part>
    ) : null
  const root = (
    <Editable.Root
      data-testid={testId('root', id)}
      {...valueProps}
      onValueChange={(next: string, details: any) => {
        onValueChange?.(next, details)
        if (!details.isCanceled) {
          setValue(next)
        }
      }}
      {...other}
    >
      <Editable.Preview data-testid={testId('preview', id)} {...options.previewProps} />
      <Editable.Input
        data-testid={testId('input', id)}
        {...named}
        {...(options.textarea ? { render: <textarea /> } : {})}
        {...options.inputProps}
      />
      {trigger('edit', Editable.EditTrigger)}
      {trigger('submit', Editable.SubmitTrigger)}
      {trigger('cancel', Editable.CancelTrigger)}
    </Editable.Root>
  )
  if (!field) {
    return root
  }
  return (
    <Field.Root data-testid={testId('field', id)} {...fieldProps}>
      <Field.Label data-testid={testId('label', id)}>{LABEL}</Field.Label>
      {root}
      {options.description ? (
        <Field.Description data-testid={testId('description', id)}>
          Shown on your profile.
        </Field.Description>
      ) : null}
      {options.error ? (
        <Field.Error data-testid={testId('error', id)} match>
          Pick another name.
        </Field.Error>
      ) : null}
    </Field.Root>
  )
}

/** The Profile between an optional Before button and an After button. */
export function Page(props: {
  rootProps?: Record<string, any>
  options?: ProfileOptions
  initial?: string
  uncontrolled?: boolean
  before?: boolean
}) {
  const { before = false, ...profile } = props
  return (
    <div data-testid="container">
      {before ? <button type="button">Before</button> : null}
      <Profile {...profile} />
      <button type="button">After</button>
    </div>
  )
}

/** Two Editables side by side: `first` ("Jane Doe") and `second` ("John Roe"), then After. */
export function Pair(props: { rootProps?: Record<string, any> }) {
  return (
    <div>
      <Profile options={{ id: 'first' }} rootProps={props.rootProps} />
      <Profile options={{ id: 'second' }} initial="John Roe" rootProps={props.rootProps} />
      <button type="button">After</button>
    </div>
  )
}

/** The Profile in an open modal Dialog with an Other button after it. */
export function InDialog(props: {
  rootProps?: Record<string, any>
  onOpenChange?: (...args: any[]) => void
}) {
  return (
    <Dialog.Root defaultOpen onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog">
          <Dialog.Title>Edit profile</Dialog.Title>
          <Profile rootProps={props.rootProps} />
          <button type="button">Other</button>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const NICKNAMES: Record<string, string> = { ada: 'Countess', grace: 'Amazing Grace' }

/** A grid Data Table whose Nickname cells each hold only an Editable. */
export function NicknameTable(props: { rootProps?: Record<string, any> }) {
  return (
    <DataTable.Root data-testid="table" grid>
      <DataTable.Caption>Members</DataTable.Caption>
      <DataTable.Header>
        <DataTable.Row data-testid="row-head">
          <DataTable.ColumnHeader column="name" data-testid="cell-head-name">
            Name
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="nickname" data-testid="cell-head-nickname">
            Nickname
          </DataTable.ColumnHeader>
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body>
        {Object.keys(NICKNAMES).map((member) => (
          <DataTable.Row key={member} value={member} data-testid={`row-${member}`}>
            <DataTable.RowHeader data-testid={`cell-${member}-name`}>
              {member === 'ada' ? 'Ada Lovelace' : 'Grace Hopper'}
            </DataTable.RowHeader>
            <DataTable.Cell data-testid={`cell-${member}-nickname`}>
              <Editable.Root defaultValue={NICKNAMES[member]} {...props.rootProps}>
                <Editable.Preview data-testid={`preview-${member}`} />
                <Editable.Input data-testid={`input-${member}`} aria-label="Nickname" />
              </Editable.Root>
            </DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable.Body>
    </DataTable.Root>
  )
}

export const root = (id?: string) => screen.getByTestId(testId('root', id))
export const preview = (id?: string) => screen.getByTestId(testId('preview', id))
export const queryPreview = (id?: string) => screen.queryByTestId(testId('preview', id))
export const input = (id?: string) => screen.getByTestId(testId('input', id)) as HTMLInputElement
export const queryInput = (id?: string) => screen.queryByTestId(testId('input', id))
export const trigger = (name: TriggerName, id?: string) =>
  screen.getByTestId(testId(`${name}-trigger`, id))
export const queryTrigger = (name: TriggerName, id?: string) =>
  screen.queryByTestId(testId(`${name}-trigger`, id))
export const field = (id?: string) => screen.getByTestId(testId('field', id))
export const label = (id?: string) => screen.getByTestId(testId('label', id))
export const button = (name: string) => screen.getByRole('button', { name })
export const status = (id?: string) => root(id).nextElementSibling as HTMLElement
export const announced = (id?: string) => (status(id).textContent ?? '').replace(/⁠/g, '')
export const cell = (member: string, column: string) =>
  screen.getByTestId(`cell-${member}-${column}`)

/** Moves focus to an element the way a reader's cursor or a script would. */
export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** Selects the first `length` characters of an element's first text node, as a drag would. */
export function selectText(element: HTMLElement, length = 4) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode()!
  const range = document.createRange()
  range.setStart(node, 0)
  range.setEnd(node, length)
  const selection = window.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
}

export function clearTextSelection() {
  window.getSelection()!.removeAllRanges()
}

/**
 * Composes `text` in the focused field and confirms it with Enter in a browser's event order:
 * Chrome and Firefox send the confirming Enter's keydown (`isComposing`, keyCode 229) before
 * `compositionend`; Safari sends `compositionend` first, then a keydown with `isComposing` false
 * and keyCode 229. Returns whether every keydown was left unprevented.
 */
export async function composeAndConfirm(text: string, order: 'chrome' | 'safari') {
  const target = document.activeElement as HTMLInputElement
  const before = target.value
  let unprevented = true
  unprevented =
    (await fireEvent.keyDown(target, { key: 'Process', keyCode: 229, isComposing: false })) &&
    unprevented
  await fireEvent.compositionStart(target, { data: '' })
  await fireEvent.input(target, {
    target: { value: before + text },
    isComposing: true,
    inputType: 'insertCompositionText',
    data: text,
  })
  if (order === 'chrome') {
    unprevented =
      (await fireEvent.keyDown(target, { key: 'Enter', keyCode: 229, isComposing: true })) &&
      unprevented
    await fireEvent.compositionEnd(target, { data: text })
  } else {
    await fireEvent.compositionEnd(target, { data: text })
    unprevented =
      (await fireEvent.keyDown(target, { key: 'Enter', keyCode: 229, isComposing: false })) &&
      unprevented
  }
  await fireEvent.keyUp(target, { key: 'Enter', keyCode: 13 })
  return unprevented
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}
