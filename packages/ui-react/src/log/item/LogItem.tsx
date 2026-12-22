'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useLogInstance } from '../root/LogRoot'

/**
 * One line or message: what is counted and announced. Elements inside it with `data-log-ignore`
 * are left out of the announcement.
 * Renders a `<div>` element.
 */
export const LogItem = function LogItem(componentProps: LogItem.Props) {
  const instance = useLogInstance()
  const partKey = React.useId()
  return usePart(instance, 'item', { ...(componentProps as UsePartProps), partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<LogItem.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface LogItemState {
  /**
   * Whether the item is still being written.
   */
  pending: boolean
}

export interface LogItemProps extends BaseUIComponentProps<'div', LogItemState> {
  /**
   * Whether the item is still being written. It is announced once, when this turns `false`.
   * @default false
   */
  pending?: boolean | undefined
  /**
   * Whether the item is announced. Pass `false` for the reader's own message or a noisy line.
   * @default true
   */
  announce?: boolean | undefined
}

export namespace LogItem {
  export type State = LogItemState
  export type Props = LogItemProps
}
