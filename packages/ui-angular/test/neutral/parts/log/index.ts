import {
  LogContent,
  LogItem,
  LogJumpToEnd,
  LogRoot,
  LogStatus,
  LogViewport,
} from '../../../../src/log'
import type { PartDef } from '../../renderer'

export const Log = {
  Root: {
    kind: 'part',
    directive: LogRoot,
    tag: 'div',
    outputs: {
      onFollowingChange: ['followingChange', (event) => [event.following, event.details]],
    },
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: LogViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: LogContent,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: LogItem,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  JumpToEnd: {
    kind: 'part',
    directive: LogJumpToEnd,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Status: {
    kind: 'part',
    directive: LogStatus,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
