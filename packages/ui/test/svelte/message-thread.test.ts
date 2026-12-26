import { afterEach } from 'vitest'
import { MessageThread } from '../../svelte/message-thread'
import { messageThreadClassName } from '../../styles/message-thread.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'MessageThread',
    Component: MessageThread,
    slot: 'message-thread',
    tag: 'div',
    className: messageThreadClassName,
  },
])
