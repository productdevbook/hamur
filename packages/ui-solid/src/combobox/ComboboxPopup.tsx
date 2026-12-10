import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'

export interface ComboboxPopupState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  transitionStatus: 'starting' | 'ending' | undefined
  empty: boolean
}

export interface ComboboxPopupProps extends PartProps<ComboboxPopupState> {
  /**
   * Determines the element to focus when the popup is opened.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (first tabbable element or popup).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, or `false`/`undefined` to do nothing.
   */
  initialFocus?: any
  /**
   * Determines the element to focus when the popup is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?: any
  [attribute: string]: any
}

/**
 * A container for the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPopup(props: ComboboxPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
