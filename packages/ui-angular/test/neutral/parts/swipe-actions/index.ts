import {
  SwipeActionsRoot,
  SwipeActionsContent,
  SwipeActionsActions,
  SwipeActionsAction,
  SwipeActionsTrigger,
} from '../../../../src/swipe-actions'
import type { PartDef } from '../../renderer'

export const SwipeActions = {
  Root: {
    kind: 'part',
    directive: SwipeActionsRoot,
    tag: 'div',
    outputs: {
      onOpenSideChange: ['openSideChange', (event) => [event.openSide, event.details]],
      onOpenSideChangeComplete: ['openSideChangeComplete', (openSide) => [openSide]],
    },
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: SwipeActionsContent,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Actions: {
    kind: 'part',
    directive: SwipeActionsActions,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Action: {
    kind: 'part',
    directive: SwipeActionsAction,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: SwipeActionsTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}
