'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { saveBarParts } from '../root/SaveBarRoot'

/**
 * Validates and saves the changes.
 * Renders a `<button>` element.
 */
export const SaveBarSave = saveBarParts.Save as unknown as React.ForwardRefExoticComponent<
  Omit<SaveBarSave.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SaveBarSaveState {
  /**
   * Whether there are unsaved changes.
   */
  dirty: boolean
  /**
   * Whether a save is running.
   */
  pending: boolean
  /**
   * Whether the last save failed.
   */
  failed: boolean
}

export interface SaveBarSaveProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SaveBarSaveState> {}

export namespace SaveBarSave {
  export type State = SaveBarSaveState
  export type Props = SaveBarSaveProps
}
