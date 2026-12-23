'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { saveBarParts } from '../root/SaveBarRoot'

/**
 * The visually hidden region that announces unsaved changes and the result of a save. Render it
 * beside the Bar.
 * Renders a `<div>` element.
 */
export const SaveBarStatus = saveBarParts.Status as unknown as React.ForwardRefExoticComponent<
  Omit<SaveBarStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SaveBarStatusState {}

export interface SaveBarStatusProps extends Omit<
  BaseUIComponentProps<'div', SaveBarStatusState>,
  'children'
> {}

export namespace SaveBarStatus {
  export type State = SaveBarStatusState
  export type Props = SaveBarStatusProps
}
