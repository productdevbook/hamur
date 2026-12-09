import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopconfirmRoot'

export interface PopconfirmPopupState {
  open: boolean
  side: string
  align: string
  transitionStatus: 'starting' | 'ending' | undefined
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
  /** Whether the promise returned by `onConfirm` has not settled yet. */
  pending: boolean
}

export interface PopconfirmPopupProps extends PartProps<PopconfirmPopupState> {
  /**
   * Determines the element to focus when the popconfirm is opened.
   * By default, focus moves to `<Popconfirm.Cancel>`, or to the popup itself when there is none.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (Cancel or the popup).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` or `null` for the default behavior, or `false`/`undefined`
   *   to do nothing.
   */
  initialFocus?: any
  /**
   * Determines the element to focus when the popconfirm is closed.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` for the default behavior, or `false`/`undefined` to do
   *   nothing.
   */
  finalFocus?: any
  [attribute: string]: any
}

/**
 * A container for the popconfirm contents, rendered as an `alertdialog`.
 * Renders a `<div>` element.
 */
export function PopconfirmPopup(props: PopconfirmPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
