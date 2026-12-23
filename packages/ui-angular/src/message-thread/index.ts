import {
  MessageThreadRoot,
  MessageThreadViewport,
  MessageThreadContent,
  MessageThreadDateSeparator,
  MessageThreadUnreadMarker,
  MessageThreadJumpToEnd,
  MessageThreadStatus,
} from './parts'
import {
  MessageThreadMessage,
  MessageThreadAuthor,
  MessageThreadTime,
  MessageThreadBody,
} from './message'
import {
  MessageThreadBranches,
  MessageThreadBranchPrevious,
  MessageThreadBranchNext,
  MessageThreadBranchCount,
} from './branches'

export {
  MessageThreadRoot,
  MessageThreadViewport,
  MessageThreadContent,
  MessageThreadDateSeparator,
  MessageThreadUnreadMarker,
  MessageThreadJumpToEnd,
  MessageThreadStatus,
  MessageThreadMessage,
  MessageThreadAuthor,
  MessageThreadTime,
  MessageThreadBody,
  MessageThreadBranches,
  MessageThreadBranchPrevious,
  MessageThreadBranchNext,
  MessageThreadBranchCount,
}
export type {
  MessageThreadRootState,
  MessageThreadViewportState,
  MessageThreadContentState,
  MessageThreadDateSeparatorState,
  MessageThreadUnreadMarkerState,
  MessageThreadJumpToEndState,
  MessageThreadStatusState,
} from './parts'
export type {
  MessageThreadMessageState,
  MessageThreadAuthorState,
  MessageThreadTimeState,
  MessageThreadBodyState,
} from './message'
export type {
  MessageThreadBranchesState,
  MessageThreadBranchPreviousState,
  MessageThreadBranchNextState,
  MessageThreadBranchCountState,
} from './branches'
export { getMessageThreadRowKey, getMessageThreadRows } from '@hamur/ui-core'
export type {
  MessageThreadAnnounce,
  MessageThreadInitialPosition,
  MessageThreadLabels,
  MessageThreadRow,
  MessageThreadRowsOptions,
} from '@hamur/ui-core'
export type { MessageThreadActions as MessageThreadRootActions } from '@hamur/ui-dom/message-thread'
export type MessageThreadRootFollowingChangeEventReason =
  | 'scroll'
  | 'trigger-press'
  | 'imperative-action'
  | 'initial'
export type MessageThreadRootFollowingChangeEventDetails =
  import('@hamur/ui-core').ChangeEventDetails<MessageThreadRootFollowingChangeEventReason>
export type MessageThreadBranchesChangeEventReason = 'previous-press' | 'next-press'
export type MessageThreadBranchesChangeEventDetails =
  import('@hamur/ui-core').ChangeEventDetails<MessageThreadBranchesChangeEventReason>

/** Every part of the message thread, for `imports: [MessageThread]`. */
export const MessageThread = [
  MessageThreadRoot,
  MessageThreadViewport,
  MessageThreadContent,
  MessageThreadDateSeparator,
  MessageThreadUnreadMarker,
  MessageThreadJumpToEnd,
  MessageThreadStatus,
  MessageThreadMessage,
  MessageThreadAuthor,
  MessageThreadTime,
  MessageThreadBody,
  MessageThreadBranches,
  MessageThreadBranchPrevious,
  MessageThreadBranchNext,
  MessageThreadBranchCount,
] as const
