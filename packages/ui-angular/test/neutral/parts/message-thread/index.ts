import {
  MessageThreadRoot,
  MessageThreadViewport,
  MessageThreadContent,
  MessageThreadMessage,
  MessageThreadAuthor,
  MessageThreadTime,
  MessageThreadBody,
  MessageThreadDateSeparator,
  MessageThreadUnreadMarker,
  MessageThreadBranches,
  MessageThreadBranchPrevious,
  MessageThreadBranchNext,
  MessageThreadBranchCount,
  MessageThreadJumpToEnd,
  MessageThreadStatus,
} from '../../../../src/message-thread'
import type { PartDef } from '../../renderer'

export { getMessageThreadRows } from '../../../../src/message-thread'

export const MessageThread = {
  Root: {
    kind: 'part',
    directive: MessageThreadRoot,
    tag: 'div',
    outputs: {
      onFollowingChange: ['followingChange', (event) => [event.following, event.details]],
    },
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: MessageThreadViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: MessageThreadContent,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Message: {
    kind: 'part',
    directive: MessageThreadMessage,
    tag: 'article',
    outputs: {},
  } satisfies PartDef,
  Author: {
    kind: 'part',
    directive: MessageThreadAuthor,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Time: {
    kind: 'part',
    directive: MessageThreadTime,
    tag: 'time',
    outputs: {},
  } satisfies PartDef,
  Body: {
    kind: 'part',
    directive: MessageThreadBody,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  DateSeparator: {
    kind: 'part',
    directive: MessageThreadDateSeparator,
    tag: 'h3',
    outputs: {},
  } satisfies PartDef,
  UnreadMarker: {
    kind: 'part',
    directive: MessageThreadUnreadMarker,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Branches: {
    kind: 'part',
    directive: MessageThreadBranches,
    tag: 'div',
    outputs: {
      onBranchChange: ['branchChange', (event) => [event.branch, event.details]],
    },
  } satisfies PartDef,
  BranchPrevious: {
    kind: 'part',
    directive: MessageThreadBranchPrevious,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  BranchNext: {
    kind: 'part',
    directive: MessageThreadBranchNext,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  BranchCount: {
    kind: 'part',
    directive: MessageThreadBranchCount,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  JumpToEnd: {
    kind: 'part',
    directive: MessageThreadJumpToEnd,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Status: {
    kind: 'part',
    directive: MessageThreadStatus,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
