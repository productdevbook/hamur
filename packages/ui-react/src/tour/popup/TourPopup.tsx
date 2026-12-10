'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { InteractionType } from '@hamur/ui-utils/useEnhancedClickHandler'
import type { Side, Align } from '../../internals/useAnchorPositioning'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import type { TourStep } from '../root/TourRoot'

/**
 * A container for the step's contents. It is focused on open and on every step change.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourPopup = tourParts.Popup as unknown as React.ForwardRefExoticComponent<
  Omit<TourPopup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TourPopupState {
  /**
   * Whether the tour is open.
   */
  open: boolean
  /**
   * The side of the target the popup is placed on.
   */
  side: Side
  /**
   * The alignment of the popup relative to the target.
   */
  align: Align
  /**
   * Whether transitions should be skipped.
   */
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the shown step is the first.
   */
  first: boolean
  /**
   * Whether the shown step is the last.
   */
  last: boolean
  /**
   * Whether the shown step is centered.
   */
  centered: boolean
  /**
   * The direction of the last step change, `undefined` on open.
   */
  direction: 'next' | 'previous' | undefined
  /**
   * Whether the next step's target is being waited for.
   */
  resolving: boolean
}

export interface TourPopupProps extends BaseUIComponentProps<'div', TourPopupState> {
  /**
   * Determines the element to focus on open and on every step change. A step's `initialFocus`
   * wins. By default, the popup itself is focused.
   *
   * - `false`: Do not move focus.
   * - `true`: Focus the popup.
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`) and
   *   `{ step, index }`. Return an element to focus, `true` or `null` to focus the popup, or
   *   `false`/`undefined` to do nothing.
   */
  initialFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((
        openType: InteractionType,
        info: { step: TourStep<any> | null; index: number },
      ) => void | boolean | HTMLElement | null)
    | undefined
  /**
   * Determines the element to focus when the tour closes.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((closeType: InteractionType) => void | boolean | HTMLElement | null)
    | undefined
}

export namespace TourPopup {
  export type State = TourPopupState
  export type Props = TourPopupProps
}
