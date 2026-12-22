'use client'
import type * as React from 'react'
import { logJumpLabel } from '@hamur/ui-dom/log'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useLogInstance } from '../root/LogRoot'

/**
 * Scrolls to the end, follows it again and moves focus to the Viewport. Rendered only while the
 * end is not followed; without children it says how many items are new.
 * Renders a `<button>` element.
 */
export const LogJumpToEnd = function LogJumpToEnd(componentProps: LogJumpToEnd.Props) {
  const instance = useLogInstance()
  const label = useSelect(instance, logJumpLabel)
  const children = componentProps.children ?? label
  return usePart(instance, 'jumpToEnd', { ...componentProps, children } as UsePartProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<LogJumpToEnd.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface LogJumpToEndState {
  /**
   * Whether the log stays at its end.
   */
  following: boolean
  /**
   * The number of items that arrived since the end was released.
   */
  unread: number
}

export interface LogJumpToEndProps
  extends NativeButtonProps, BaseUIComponentProps<'button', LogJumpToEndState> {
  /**
   * Whether to keep the button in the DOM, `inert`, while the log follows its end.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace LogJumpToEnd {
  export type State = LogJumpToEndState
  export type Props = LogJumpToEndProps
}
