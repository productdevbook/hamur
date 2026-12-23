import * as React from 'react'
import { getMessageThreadRows, MessageThread } from '@hamur/ui-react/message-thread'

interface Message {
  id: string
  author: string
  text: string
  date: number
  own?: boolean
  pending?: boolean
}

const at = (day: number, hour: number, minute: number) => Date.UTC(2026, 2, day, hour, minute)
const initial: Message[] = [
  { id: '1', author: 'Ada', text: 'The release branch is cut.', date: at(9, 17, 41) },
  { id: '2', author: 'Ada', text: 'I left the changelog for the morning.', date: at(9, 17, 42) },
  { id: '3', author: 'You', text: 'Thanks. I will write it.', date: at(9, 17, 50), own: true },
  { id: '4', author: 'Grace', text: 'The changelog reads well.', date: at(10, 9, 12) },
  { id: '5', author: 'Grace', text: 'One entry is missing: the upload step.', date: at(10, 9, 13) },
  { id: '6', author: 'Linus', text: 'I can add it after the build.', date: at(10, 9, 20) },
  { id: '7', author: 'Grace', text: 'No rush, we tag at noon.', date: at(10, 9, 22) },
  { id: '8', author: 'Linus', text: 'The build is green.', date: at(10, 9, 41) },
]
const answer = 'Added it under Uploads. Have one more look before we tag.'

export default function MessageThreadExample() {
  const [messages, setMessages] = React.useState(initial)
  const [draft, setDraft] = React.useState('')
  const next = React.useRef(initial.length + 1)
  const timers = React.useRef(new Set<ReturnType<typeof setInterval>>())
  React.useEffect(() => {
    const running = timers.current
    return () => running.forEach(clearInterval)
  }, [])
  const rows = getMessageThreadRows(messages, {
    getId: (message) => message.id,
    getAuthor: (message) => message.author,
    getDate: (message) => message.date,
    timeZone: 'UTC',
    unreadId: '4',
  })

  function send(event: React.FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    const sent = String(next.current++)
    const reply = String(next.current++)
    const date = messages[messages.length - 1].date + 60_000
    setDraft('')
    setMessages((current) => [
      ...current,
      { id: sent, author: 'You', text, date, own: true },
      { id: reply, author: 'Grace', text: '', date, pending: true },
    ])
    const words = answer.split(' ')
    let count = 0
    const timer = setInterval(() => {
      count += 1
      const done = count === words.length
      setMessages((current) =>
        current.map((message) =>
          message.id === reply
            ? { ...message, text: words.slice(0, count).join(' '), pending: !done }
            : message,
        ),
      )
      if (done) {
        clearInterval(timer)
        timers.current.delete(timer)
      }
    }, 120)
    timers.current.add(timer)
  }

  return (
    <div className="stack">
      <MessageThread.Root className="thread-box" locale="en-US" timeZone="UTC">
        <MessageThread.Viewport className="thread-view" aria-label="Release team">
          <MessageThread.Content className="thread-content">
            {rows.map((row) =>
              row.type === 'date' ? (
                <MessageThread.DateSeparator key={row.key} className="thread-day" date={row.date} />
              ) : row.type === 'unread' ? (
                <MessageThread.UnreadMarker key={row.key} className="thread-new" />
              ) : (
                <MessageThread.Message
                  key={row.key}
                  className="thread-message"
                  messageId={row.message.id}
                  own={row.message.own}
                  pending={row.message.pending}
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
              ),
            )}
          </MessageThread.Content>
        </MessageThread.Viewport>
        <MessageThread.JumpToEnd className="button thread-jump" />
        <MessageThread.Status />
      </MessageThread.Root>
      <form className="row thread-composer" onSubmit={send}>
        <input
          className="thread-input"
          aria-label="Message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" className="button">
          Send
        </button>
      </form>
    </div>
  )
}
