import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SelectRoot'

export interface SelectPopupState {
  /** Whether the select popup is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
}

export interface SelectPopupProps extends PartProps<SelectPopupState> {
  /**
   * Determines the element to focus when the select popup is closed.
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
 * A container for the select list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectPopup(props: SelectPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
