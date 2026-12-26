import { afterEach, expect, it } from 'vitest'
import {
  MessageThread,
  MessageThreadViewport,
  MessageThreadContent,
  MessageThreadMessage,
  MessageThreadAuthor,
  MessageThreadBody,
} from '../../react/message-thread.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('marks the outgoing message and separates its body from its author', async () => {
  const root = await render(
    <MessageThread>
      <MessageThreadViewport aria-label="Team">
        <MessageThreadContent>
          <MessageThreadMessage messageId="m1" own>
            <MessageThreadAuthor>You</MessageThreadAuthor>
            <MessageThreadBody>Ready</MessageThreadBody>
          </MessageThreadMessage>
        </MessageThreadContent>
      </MessageThreadViewport>
    </MessageThread>,
  )
  const message = root.querySelector('[data-own]')!
  expect(message.querySelector('[data-slot="message-thread-author"]')?.textContent).toBe('You')
  expect(message.querySelector('[data-slot="message-thread-body"]')?.textContent).toBe('Ready')
})
