'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { logParts } from '../root/LogRoot'

/**
 * The box that holds the items and grows with them.
 * Renders a `<div>` element.
 */
export const LogContent = logParts.Content as unknown as React.ForwardRefExoticComponent<
  Omit<LogContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface LogContentState {}

export interface LogContentProps extends BaseUIComponentProps<'div', LogContent.State> {}

export namespace LogContent {
  export type State = LogContentState
  export type Props = LogContentProps
}
