'use client'
import * as React from 'react'
import { getMessageThreadPrehydrationScript } from '@hamur/ui-dom/message-thread-prehydration'
import type { MessageThreadInitialPosition } from '@hamur/ui-core'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMessageThreadInstance } from '../root/MessageThreadRoot'

/**
 * The scroll container, focusable and with the `log` role. Name it with `aria-label` or
 * `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const MessageThreadViewport = function MessageThreadViewport(
  componentProps: MessageThreadViewport.Props,
) {
  const instance = useMessageThreadInstance()
  const element = usePart(instance, 'viewport', componentProps as UsePartProps, 'div')
  if (!componentProps.renderBeforeHydration) {
    return element
  }
  const { initialPosition } = instance.options as {
    initialPosition: MessageThreadInitialPosition
  }
  return (
    <React.Fragment>
      {element}
      <PrehydrationScript script={getMessageThreadPrehydrationScript(initialPosition)} />
    </React.Fragment>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MessageThreadViewportState {
  /**
   * Whether the thread stays at its end.
   */
  following: boolean
  /**
   * Whether the thread is scrolled to its start.
   */
  atStart: boolean
}

export interface MessageThreadViewportProps extends BaseUIComponentProps<
  'div',
  MessageThreadViewportState
> {
  /**
   * Whether to render an inline script that scrolls to where the thread opens before React
   * hydrates, so server-rendered HTML shows the right messages at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace MessageThreadViewport {
  export type State = MessageThreadViewportState
  export type Props = MessageThreadViewportProps
}
