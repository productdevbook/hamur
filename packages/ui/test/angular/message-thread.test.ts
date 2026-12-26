import { afterEach } from 'vitest'
import { MessageThread } from '../../angular/message-thread/message-thread.ts'
import { messageThreadClassName } from '../../styles/message-thread.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'MessageThread',
    imports: [MessageThread],
    template: `<div uiMessageThread class="mt-7"></div>`,
    slot: 'message-thread',
    tag: 'div',
    className: messageThreadClassName,
  },
])
