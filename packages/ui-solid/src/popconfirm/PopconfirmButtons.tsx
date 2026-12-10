import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopconfirmRoot'

export interface PopconfirmButtonState {
  /** Whether the button is disabled. */
  disabled: boolean
  /** Whether the promise returned by `onConfirm` has not settled yet. */
  pending: boolean
}

export interface PopconfirmButtonProps extends PartProps<PopconfirmButtonState> {
  /** Whether the button ignores presses. */
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that closes the popconfirm without confirming.
 * It is focused when the popup opens, and stays usable while a confirm is pending.
 * Renders a `<button>` element.
 */
export function PopconfirmCancel(props: PopconfirmButtonProps): JSX.Element {
  return createComponent(parts.Cancel, props as never)
}

/**
 * A button that calls the root's `onConfirm` and closes the popconfirm.
 * While the promise `onConfirm` returned is pending, presses are ignored and it has `aria-disabled`.
 * Renders a `<button>` element.
 */
export function PopconfirmConfirm(props: PopconfirmButtonProps): JSX.Element {
  return createComponent(parts.Confirm, props as never)
}

export type PopconfirmCancelProps = PopconfirmButtonProps
export type PopconfirmConfirmProps = PopconfirmButtonProps
export type PopconfirmCancelState = PopconfirmButtonState
export type PopconfirmConfirmState = PopconfirmButtonState
