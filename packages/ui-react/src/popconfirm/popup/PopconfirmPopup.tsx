'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import type { InteractionType } from '@hamur/ui-utils/useEnhancedClickHandler'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  TransitionStatus,
} from '../../internals/primitive-popup'

/**
 * A container for the popconfirm contents, rendered as an `alertdialog`.
 * Renders a `<div>` element.
 */
export const PopconfirmPopup = anchoredPopupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm')
  .Popup as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmPopup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopconfirmPopupState {
  /**
   * Whether the popconfirm is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether transitions should be skipped.
   */
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
  /**
   * Whether the promise returned by `onConfirm` has not settled yet.
   */
  pending: boolean
}

export interface PopconfirmPopupProps extends BaseUIComponentProps<'div', PopconfirmPopupState> {
  /**
   * Determines the element to focus when the popconfirm is opened.
   * By default, focus moves to `<Popconfirm.Cancel>`, or to the popup itself when there is none.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (Cancel or the popup).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.
   */
  initialFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((openType: InteractionType) => void | boolean | HTMLElement | null)
    | undefined
  /**
   * Determines the element to focus when the popconfirm is closed.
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

export namespace PopconfirmPopup {
  export type State = PopconfirmPopupState
  export type Props = PopconfirmPopupProps
}
