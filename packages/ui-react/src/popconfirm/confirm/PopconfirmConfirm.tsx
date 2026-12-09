'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

/**
 * A button that calls the root's `onConfirm` and closes the popconfirm.
 * While the promise `onConfirm` returned is pending, presses are ignored and it has `aria-disabled`.
 * Renders a `<button>` element.
 */
export const PopconfirmConfirm = anchoredPopupParts(
  popconfirmPrimitive,
  popconfirmTags,
  'Popconfirm',
).Confirm as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmConfirm.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface PopconfirmConfirmState {
  /**
   * Whether the button is disabled.
   */
  disabled: boolean
  /**
   * Whether the promise returned by `onConfirm` has not settled yet.
   */
  pending: boolean
}

export interface PopconfirmConfirmProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PopconfirmConfirmState> {
  /**
   * Whether the button ignores presses. A pending confirm writes `aria-disabled` instead.
   */
  disabled?: boolean | undefined
}

export namespace PopconfirmConfirm {
  export type State = PopconfirmConfirmState
  export type Props = PopconfirmConfirmProps
}
