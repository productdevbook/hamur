'use client'
import type * as React from 'react'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

/**
 * A button that closes the popover.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export const PopoverClose = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')
  .Close as unknown as React.ForwardRefExoticComponent<
  Omit<PopoverClose.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface PopoverCloseState {}

export interface PopoverCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PopoverCloseState> {}

export namespace PopoverClose {
  export type State = PopoverCloseState
  export type Props = PopoverCloseProps
}
