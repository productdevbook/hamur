'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { logParts } from '../root/LogRoot'

/**
 * The visually hidden live region new items are announced in. Place it last in the Root.
 * Renders a `<div>` element.
 */
export const LogStatus = logParts.Status as unknown as React.ForwardRefExoticComponent<
  Omit<LogStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface LogStatusState {}

export interface LogStatusProps extends Omit<
  BaseUIComponentProps<'div', LogStatus.State>,
  'children'
> {}

export namespace LogStatus {
  export type State = LogStatusState
  export type Props = LogStatusProps
}
