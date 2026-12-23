import * as React from 'react'
import { InfiniteScroll } from '@hamur/ui-react/infinite-scroll'
import { getMessageThreadRows, MessageThread } from '@hamur/ui-react/message-thread'
import type { MessageThreadRootActions } from '@hamur/ui-react/message-thread'

interface Message {
  id: number
  author: string
  text: string
  date: number
}

const PAGE = 20
const PINNED = 45
const authors = ['Ada', 'Grace', 'Linus']
const lines = [
  'Pushed the fix, the build is running.',
  'Can you look at the failing test?',
  'It passes here. I will rerun it.',
  'Merged. Thanks for the quick review.',
]
const start = Date.UTC(2026, 2, 8, 9)

function makeMessages(from: number, to: number): Message[] {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const id = from + index
    return {
      id,
      author: authors[Math.floor(id / 3) % authors.length],
      text: id === PINNED ? 'Release notes are due on Friday.' : lines[id % lines.length],
      date: start + id * 47 * 60_000,
    }
  })
}

export default function MessageThreadHistoryExample() {
  const [messages, setMessages] = React.useState(() => makeMessages(41, 60))
  const threadHandle = React.useRef<MessageThreadRootActions | null>(null)
  const rows = getMessageThreadRows(messages, {
    getId: (message) => String(message.id),
    getAuthor: (message) => message.author,
    getDate: (message) => message.date,
    timeZone: 'UTC',
  })

  async function load() {
    const first = messages[0].id
    const older = await new Promise<Message[]>((resolve) =>
      setTimeout(() => resolve(makeMessages(Math.max(1, first - PAGE), first - 1)), 400),
    )
    setMessages((current) => [...older, ...current])
  }

  return (
    <div className="stack">
      <button
        type="button"
        className="button"
        onClick={() => threadHandle.current?.scrollToMessage(String(PINNED), { focus: true })}
      >
        Show the pinned message
      </button>
      <InfiniteScroll.Root
        hasMore={false}
        hasMoreStart={messages[0].id > 1}
        itemCount={messages.length}
        onLoadMore={load}
      >
        <MessageThread.Root
          className="thread-box"
          locale="en-US"
          timeZone="UTC"
          actionsRef={threadHandle}
        >
          <MessageThread.Viewport className="thread-view" aria-label="Project history">
            <InfiniteScroll.Sentinel side="start" className="thread-edge">
              <InfiniteScroll.Loading>Loading older messages…</InfiniteScroll.Loading>
              <InfiniteScroll.End>This is the start of the conversation.</InfiniteScroll.End>
              <InfiniteScroll.Trigger className="button">
                Load older messages
              </InfiniteScroll.Trigger>
            </InfiniteScroll.Sentinel>
            <MessageThread.Content className="thread-content">
              {rows.map((row) =>
                row.type === 'date' ? (
                  <MessageThread.DateSeparator
                    key={row.key}
                    className="thread-day"
                    date={row.date}
                  />
                ) : row.type === 'message' ? (
                  <MessageThread.Message
                    key={row.key}
                    className="thread-message"
                    messageId={String(row.message.id)}
                    groupStart={row.groupStart}
                    groupEnd={row.groupEnd}
                  >
                    <MessageThread.Author className="thread-author">
                      {row.message.author}
                    </MessageThread.Author>
                    <MessageThread.Time className="thread-time" date={row.message.date} />
                    <MessageThread.Body className="thread-body">
                      {row.message.text}
                    </MessageThread.Body>
                  </MessageThread.Message>
                ) : null,
              )}
            </MessageThread.Content>
          </MessageThread.Viewport>
          <MessageThread.JumpToEnd className="button thread-jump" />
          <MessageThread.Status />
        </MessageThread.Root>
      </InfiniteScroll.Root>
      <p className="muted">{messages.length} of 60 messages loaded</p>
    </div>
  )
}
