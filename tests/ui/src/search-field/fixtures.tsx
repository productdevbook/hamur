import * as React from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { SearchField } from '@base-ui/react/search-field'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { typeInOneTask } from '../tags-input/fixtures'

/**
 * Shared by the Search Field suites. Upstream has no search field: the decisions in
 * `docs/design/log/search-field.md` are the spec, on top of section 5 of
 * `search-field-research.md`.
 *
 * `Search` writes the four parts in the order Icon, Input, Clear (test ids `root`, `icon`, `input`,
 * `clear`); the `*Props` go to their part, `wrapperProps` to the `div` around the Root (an
 * ancestor's `onKeyDown`), and `around` adds buttons "before" and "after" outside the Root.
 * `ControlledSearch` holds `value` in state and passes every change to `onValueChange` before
 * applying it. `InPopup` puts a `Search` in an open Dialog, an open Popover, or a Popover inside an
 * open Dialog that the test opens with its trigger (`popover-trigger`).
 */
export interface SearchProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  clearProps?: Record<string, any>
  iconProps?: Record<string, any>
  wrapperProps?: Record<string, any>
  around?: boolean
}

export function Search(props: SearchProps) {
  const {
    rootProps = {},
    inputProps = {},
    clearProps = {},
    iconProps = {},
    wrapperProps = {},
    around = false,
  } = props
  return (
    <div {...wrapperProps}>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <SearchField.Root data-testid="root" {...rootProps}>
        <SearchField.Icon data-testid="icon" {...iconProps} />
        <SearchField.Input data-testid="input" {...inputProps} />
        <SearchField.Clear data-testid="clear" {...clearProps} />
      </SearchField.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export interface ControlledSearchProps extends SearchProps {
  initial?: string
  onValueChange?: (value: string, details: any) => void
}

export function ControlledSearch(props: ControlledSearchProps) {
  const { initial = '', onValueChange, rootProps = {}, ...rest } = props
  const [value, setValue] = React.useState(initial)
  return (
    <Search
      {...rest}
      rootProps={{
        ...rootProps,
        value,
        onValueChange: (next: string, details: any) => {
          onValueChange?.(next, details)
          if (!details.isCanceled) {
            setValue(next)
          }
        },
      }}
    />
  )
}

export type PopupKind = 'dialog' | 'popover' | 'popover in dialog'

export interface InPopupProps extends SearchProps {
  kind: PopupKind
  hover?: boolean
  onDialogOpenChange?: (open: boolean, details: any) => void
  onPopoverOpenChange?: (open: boolean, details: any) => void
}

export function InPopup(props: InPopupProps) {
  const { kind, hover, onDialogOpenChange, onPopoverOpenChange, ...rest } = props
  const popover = (search: React.ReactNode) => (
    <Popover.Root defaultOpen={kind === 'popover'} onOpenChange={onPopoverOpenChange}>
      <Popover.Trigger data-testid="popover-trigger" openOnHover={hover}>
        Filter
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="popover">{search}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
  const dialog = (content: React.ReactNode) => (
    <Dialog.Root defaultOpen onOpenChange={onDialogOpenChange}>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog">
          <Dialog.Title>Find</Dialog.Title>
          {hover && <button type="button">Other</button>}
          {content}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
  const search = <Search {...rest} />
  if (kind === 'dialog') {
    return dialog(search)
  }
  if (kind === 'popover') {
    return popover(search)
  }
  return dialog(popover(search))
}

/**
 * The docs' recipe for `type="search"` (decision 36): the native cancel button hidden by CSS, so
 * the Clear is the only clear control.
 */
export const NATIVE_CANCEL_CSS =
  "input[type='search']::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; display: none; }"

export const root = () => screen.getByTestId('root')
export const input = () => screen.getByTestId<HTMLInputElement>('input')
export const clear = () => screen.getByTestId('clear')
export const queryClear = () => screen.queryByTestId('clear')
export const icon = () => screen.getByTestId('icon')

export const entries = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

/** The reasons of every `onValueChange` call, in order. */
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** A `keydown` on the Input; `true` when nothing called `preventDefault()`. */
export async function keyDown(key: string, init: Record<string, any> = {}) {
  return fireEvent.keyDown(input(), { key, ...init })
}

/**
 * A `keydown` on the Input dispatched as a plain DOM event, for an Input that is not or cannot be
 * the active element (read-only, disabled); `true` when nothing called `preventDefault()`.
 */
export async function dispatchKeyDown(key: string) {
  let notPrevented = true
  await act(() => {
    notPrevented = input().dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
  return notPrevented
}

/** `compositionstart`, then the `input` of a composing `text`, as an IME sends them. */
export async function compose(text: string) {
  await fireEvent.compositionStart(input(), { data: '' })
  await fireEvent.input(input(), { target: { value: text }, isComposing: true })
}

/**
 * `compositionend` and a `keydown` of `key` in one task, the order WebKit fires them in (the
 * `keydown` arrives without `isComposing` and without key code 229). Returns the `keydown`'s
 * `dispatchEvent` result.
 */
export async function endCompositionThenKey(data: string, key: string) {
  let notPrevented = true
  await act(() => {
    const element = input()
    element.dispatchEvent(new CompositionEvent('compositionend', { data, bubbles: true }))
    notPrevented = element.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
  return notPrevented
}

/** Lets timers queued with a 0 delay run, and the framework render after each. */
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
  await new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}
