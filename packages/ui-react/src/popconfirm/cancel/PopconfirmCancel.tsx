'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

/**
 * A button that closes the popconfirm without confirming.
 * It is focused when the popup opens, and stays usable while a confirm is pending.
 * Renders a `<button>` element.
 */
export const PopconfirmCancel = anchoredPopupParts(
  popconfirmPrimitive,
  popconfirmTags,
  'Popconfirm',
).Cancel as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmCancel.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface PopconfirmCancelState {
  /**
   * Whether the button is disabled.
   */
  disabled: boolean
  /**
   * Whether the promise returned by `onConfirm` has not settled yet.
   */
  pending: boolean
}

export interface PopconfirmCancelProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PopconfirmCancelState> {
  /**
   * Whether the button ignores presses.
   */
  disabled?: boolean | undefined
}

export namespace PopconfirmCancel {
  export type State = PopconfirmCancelState
  export type Props = PopconfirmCancelProps
}
