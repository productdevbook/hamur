'use client'
import type * as React from 'react'
import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  messageThreadBranchCount,
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
} from '@hamur/ui-dom/message-thread'
import {
  createParts,
  instanceContext,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useMessageThreadMessageInstance } from '../message/MessageThreadMessage'

export const messageThreadBranchesParts = createParts(
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
)
const BranchesRoot = messageThreadBranchesParts.Root as React.FC<
  MessageThreadBranches.Props & { message: unknown }
>

/**
 * Groups the controls of a message's alternative replies. Nothing is rendered for one.
 * Renders a `<div>` element.
 */
export const MessageThreadBranches = function MessageThreadBranches(
  componentProps: MessageThreadBranches.Props,
) {
  const message = useMessageThreadMessageInstance()
  return <BranchesRoot {...componentProps} message={message} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadBranches.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MessageThreadBranchesState {
  /**
   * The branch that is shown, from 0.
   */
  branch: number
  /**
   * How many branches the message has.
   */
  branchCount: number
}

export type MessageThreadBranchesChangeEventReason = 'previous-press' | 'next-press'

export type MessageThreadBranchesChangeEventDetails =
  ChangeEventDetails<MessageThreadBranchesChangeEventReason>

export interface MessageThreadBranchesProps extends BaseUIComponentProps<
  'div',
  MessageThreadBranchesState
> {
  /**
   * The branch of the message that is shown, from 0.
   */
  branch?: number | undefined
  /**
   * The branch that is shown when the component is initially rendered, from 0.
   * @default 0
   */
  defaultBranch?: number | undefined
  /**
   * Event handler called when another branch is asked for.
   */
  onBranchChange?:
    | ((branch: number, eventDetails: MessageThreadBranches.ChangeEventDetails) => void)
    | undefined
  /**
   * How many branches the message has. Nothing is rendered for one.
   * @default 1
   */
  branchCount?: number | undefined
}

export namespace MessageThreadBranches {
  export type State = MessageThreadBranchesState
  export type Props = MessageThreadBranchesProps
  export type ChangeEventReason = MessageThreadBranchesChangeEventReason
  export type ChangeEventDetails = MessageThreadBranchesChangeEventDetails
}

/**
 * Shows the branch before.
 * Renders a `<button>` element.
 */
export const MessageThreadBranchPrevious =
  messageThreadBranchesParts.Previous as unknown as React.ForwardRefExoticComponent<
    Omit<MessageThreadBranchPrevious.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface MessageThreadBranchPreviousState {
  /**
   * Whether there is no branch further on.
   */
  disabled: boolean
}

export interface MessageThreadBranchPreviousProps
  extends NativeButtonProps, BaseUIComponentProps<'button', MessageThreadBranchPreviousState> {}

export namespace MessageThreadBranchPrevious {
  export type State = MessageThreadBranchPreviousState
  export type Props = MessageThreadBranchPreviousProps
}

/**
 * Shows the branch after.
 * Renders a `<button>` element.
 */
export const MessageThreadBranchNext =
  messageThreadBranchesParts.Next as unknown as React.ForwardRefExoticComponent<
    Omit<MessageThreadBranchNext.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface MessageThreadBranchNextState {
  /**
   * Whether there is no branch further on.
   */
  disabled: boolean
}

export interface MessageThreadBranchNextProps
  extends NativeButtonProps, BaseUIComponentProps<'button', MessageThreadBranchNextState> {}

export namespace MessageThreadBranchNext {
  export type State = MessageThreadBranchNextState
  export type Props = MessageThreadBranchNextProps
}

/**
 * The place of the branch shown among all of them; "2 / 3" without children.
 * Renders a `<span>` element.
 */
export const MessageThreadBranchCount = function MessageThreadBranchCount(
  componentProps: MessageThreadBranchCount.Props,
) {
  const instance = useRootInstance(
    instanceContext(messageThreadBranchesPrimitive),
    'MessageThreadBranches',
  )
  const count = useSelect(instance, messageThreadBranchCount)
  const children = componentProps.children ?? count
  return usePart(instance, 'count', { ...componentProps, children } as UsePartProps, 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<MessageThreadBranchCount.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface MessageThreadBranchCountState {
  /**
   * The branch that is shown, from 0.
   */
  branch: number
  /**
   * How many branches the message has.
   */
  branchCount: number
}

export interface MessageThreadBranchCountProps extends BaseUIComponentProps<
  'span',
  MessageThreadBranchCountState
> {}

export namespace MessageThreadBranchCount {
  export type State = MessageThreadBranchCountState
  export type Props = MessageThreadBranchCountProps
}
