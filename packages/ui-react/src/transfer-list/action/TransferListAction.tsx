'use client'
import * as React from 'react'
import type { TransferListActionName } from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useTransferListInstance } from '../root/TransferListRoot'

/**
 * A button that moves items: the selection to the other List, every shown item, or the chosen
 * selection one place up or down. While its action does not apply it is `aria-disabled` and
 * keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListAction(
  componentProps: TransferListAction.Props & React.RefAttributes<HTMLButtonElement>,
) {
  const instance = useTransferListInstance()
  const props = { ...componentProps, partKey: React.useId() }
  return usePart(instance, 'action', props as UsePartProps, 'button')
}

export interface TransferListActionState {
  /**
   * The action the button performs.
   */
  action: TransferListActionName
  /**
   * Whether the action does not apply now.
   */
  disabled: boolean
}

export interface TransferListActionProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TransferListActionState> {
  /**
   * What the button does.
   */
  action: TransferListActionName
  /**
   * Whether the button stays focusable while its action does not apply.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace TransferListAction {
  export type State = TransferListActionState
  export type Props = TransferListActionProps
}
