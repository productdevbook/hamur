import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopoverRoot'

export interface PopoverPopupState {
  open: boolean
  side: string
  align: string
  transitionStatus: 'starting' | 'ending' | undefined
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
}

export interface PopoverPopupProps extends PartProps<PopoverPopupState> {
  /**
   * Determines the element to focus when the popover is opened.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (first tabbable element or popup).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` for the default behavior, or `false`/`undefined` to
   *   do nothing.
   */
  initialFocus?: any
  /**
   * Determines the element to focus when the popover is closed.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` for the default behavior, or `false`/`undefined` to
   *   do nothing.
   */
  finalFocus?: any
  [attribute: string]: any
}

/**
 * A container for the popover contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverPopup(props: PopoverPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
