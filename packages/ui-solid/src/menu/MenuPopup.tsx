import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './MenuRoot'

export interface MenuPopupState {
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the menu is currently open. */
  open: boolean
  /** Whether the component is nested. */
  nested: boolean
  /** The instant type of the menu. */
  instant: string | undefined
}

export interface MenuPopupProps extends PartProps<MenuPopupState> {
  id?: string | undefined
  /**
   * Determines the element to focus when the menu is closed.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, or `false`/`undefined`
   *   to do nothing.
   */
  finalFocus?: any
  [attribute: string]: any
}

/**
 * A container for the menu items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPopup(props: MenuPopupProps): JSX.Element {
  return createComponent(
    parts.Popup,
    merge(props, {
      get named() {
        return Boolean(props['aria-label'] || props['aria-labelledby'])
      },
    }) as never,
  )
}
