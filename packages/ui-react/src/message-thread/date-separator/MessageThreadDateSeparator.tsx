'use client'
import * as React from 'react'
import { messageThreadDate } from '@hamur/ui-dom/message-thread'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMessageThreadDates } from '../root/MessageThreadRoot'

/**
 * The heading of a day. Without children it writes the `date` in a `<time>`. Use `render` for
 * another heading level.
 * Renders an `<h3>` element.
 */
export const MessageThreadDateSeparator = function MessageThreadDateSeparator(
  componentProps: MessageThreadDateSeparator.Props,
) {
  const instance = useMessageThreadDates()
  const partKey = React.useId()
  let { children } = componentProps
  if (children === undefined) {
    const { dateTime, text } = messageThreadDate(instance.state, instance.options, componentProps)
    children = <time dateTime={dateTime}>{text}</time>
  }
  return usePart(
    instance,
    'dateSeparator',
    { ...componentProps, children, partKey } as UsePartProps,
    'h3',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadDateSeparator.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface MessageThreadDateSeparatorState {}

export interface MessageThreadDateSeparatorProps extends BaseUIComponentProps<
  'h3',
  MessageThreadDateSeparatorState
> {
  /**
   * A moment of the day the messages below it were written on.
   */
  date: Date | number
  /**
   * How the date is written. With it "Today" and "Yesterday" are not used.
   */
  format?: Intl.DateTimeFormatOptions | undefined
}

export namespace MessageThreadDateSeparator {
  export type State = MessageThreadDateSeparatorState
  export type Props = MessageThreadDateSeparatorProps
}
