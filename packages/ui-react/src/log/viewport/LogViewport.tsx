'use client'
import * as React from 'react'
import { getLogPrehydrationScript } from '@hamur/ui-dom'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useLogInstance } from '../root/LogRoot'

/**
 * The scroll container, focusable and with the `log` role. Name it with `aria-label` or
 * `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const LogViewport = function LogViewport(componentProps: LogViewport.Props) {
  const element = usePart(useLogInstance(), 'viewport', componentProps as UsePartProps, 'div')
  if (!componentProps.renderBeforeHydration) {
    return element
  }
  return (
    <React.Fragment>
      {element}
      <PrehydrationScript script={getLogPrehydrationScript()} />
    </React.Fragment>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<LogViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface LogViewportState {
  /**
   * Whether the log stays at its end.
   */
  following: boolean
  /**
   * Whether the log is scrolled to its start.
   */
  atStart: boolean
}

export interface LogViewportProps extends BaseUIComponentProps<'div', LogViewportState> {
  /**
   * Whether to render an inline script that scrolls to the end before React hydrates, so
   * server-rendered HTML shows the latest lines at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace LogViewport {
  export type State = LogViewportState
  export type Props = LogViewportProps
}
