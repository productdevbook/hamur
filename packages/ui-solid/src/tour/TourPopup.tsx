import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './TourRoot'
import type { TourStep } from './TourRoot'

export interface TourPopupState {
  /** Whether the tour is open. */
  open: boolean
  /** The side of the target the popup is placed on. */
  side: string
  /** The alignment of the popup relative to the target. */
  align: string
  /** Whether transitions should be skipped. */
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the shown step is the first. */
  first: boolean
  /** Whether the shown step is the last. */
  last: boolean
  /** Whether the shown step is centered. */
  centered: boolean
  /** The direction of the last step change, `undefined` on open. */
  direction: 'next' | 'previous' | undefined
  /** Whether the next step's target is being waited for. */
  resolving: boolean
}

export interface TourPopupProps extends PartProps<TourPopupState> {
  /**
   * Determines the element to focus on open and on every step change. A step's `initialFocus`
   * wins. By default, the popup itself is focused.
   *
   * - `false`: Do not move focus.
   * - `true`: Focus the popup.
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`) and
   *   `{ step, index }`. Return an element to focus, `true` or `null` to focus the popup, or
   *   `false`/`undefined` to do nothing.
   */
  initialFocus?:
    | boolean
    | { readonly current: HTMLElement | null }
    | ((
        openType: string,
        info: { step: TourStep<any> | null; index: number },
      ) => void | boolean | HTMLElement | null)
    | undefined
  /**
   * Determines the element to focus when the tour closes.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` or `null` for the default behavior, or
   *   `false`/`undefined` to do nothing.
   */
  finalFocus?:
    | boolean
    | { readonly current: HTMLElement | null }
    | ((closeType: string) => void | boolean | HTMLElement | null)
    | undefined
  [attribute: string]: any
}

/**
 * A container for the step's contents. It is focused on open and on every step change.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourPopup(props: TourPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}

export namespace TourPopup {
  export type State = TourPopupState
  export type Props = TourPopupProps
}
