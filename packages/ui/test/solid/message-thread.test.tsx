import { afterEach } from 'vitest'
import { MessageThread } from '../../solid/message-thread.tsx'
import { messageThreadClassName } from '../../styles/message-thread.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'MessageThread',
    Component: MessageThread,
    slot: 'message-thread',
    tag: 'div',
    className: messageThreadClassName,
  },
])
