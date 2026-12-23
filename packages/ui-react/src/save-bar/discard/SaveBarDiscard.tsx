'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { saveBarParts } from '../root/SaveBarRoot'

/**
 * Puts the last saved values back.
 * Renders a `<button>` element.
 */
export const SaveBarDiscard = saveBarParts.Discard as unknown as React.ForwardRefExoticComponent<
  Omit<SaveBarDiscard.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SaveBarDiscardState {
  /**
   * Whether there are unsaved changes.
   */
  dirty: boolean
  /**
   * Whether a save is running.
   */
  pending: boolean
}

export interface SaveBarDiscardProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SaveBarDiscardState> {}

export namespace SaveBarDiscard {
  export type State = SaveBarDiscardState
  export type Props = SaveBarDiscardProps
}
