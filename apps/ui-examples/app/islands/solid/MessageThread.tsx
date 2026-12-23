import { createMemo, createSignal, For, onCleanup, untrack } from 'solid-js'
import { getMessageThreadRows, MessageThread } from '@hamur/ui-solid/message-thread'
import type { MessageThreadRow } from '@hamur/ui-solid/message-thread'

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
  const [messages, setMessages] = createSignal(initial)
  const [draft, setDraft] = createSignal('')
  const timers = new Set<ReturnType<typeof setInterval>>()
  let next = initial.length + 1
  onCleanup(() => timers.forEach(clearInterval))
  const rows = createMemo(() =>
    getMessageThreadRows(messages(), {
      getId: (message) => message.id,
      getAuthor: (message) => message.author,
      getDate: (message) => message.date,
      timeZone: 'UTC',
      unreadId: '4',
    }),
  )

  function send(event: SubmitEvent) {
    event.preventDefault()
    const text = draft().trim()
    if (!text) return
    const sent = String(next++)
    const reply = String(next++)
    const date = messages()[messages().length - 1].date + 60_000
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
        timers.delete(timer)
      }
    }, 120)
    timers.add(timer)
  }

  return (
    <div class="stack">
      <MessageThread.Root class="thread-box" locale="en-US" timeZone="UTC">
        <MessageThread.Viewport class="thread-view" aria-label="Release team">
          <MessageThread.Content class="thread-content">
            <For each={rows()} keyed={(row) => row.key}>
              {(row) => <Row row={row} />}
            </For>
          </MessageThread.Content>
        </MessageThread.Viewport>
        <MessageThread.JumpToEnd class="button thread-jump" />
        <MessageThread.Status />
      </MessageThread.Root>
      <form class="row thread-composer" onSubmit={send}>
        <input
          class="thread-input"
          aria-label="Message"
          value={draft()}
          onInput={(event) => setDraft(event.currentTarget.value)}
        />
        <button type="submit" class="button">
          Send
        </button>
      </form>
    </div>
  )
}

function Row(props: { row: () => MessageThreadRow<Message> }) {
  // A key keeps its row type.
  const type = untrack(() => props.row().type)
  if (type === 'date') {
    const row = () => props.row() as Extract<MessageThreadRow<Message>, { type: 'date' }>
    return <MessageThread.DateSeparator class="thread-day" date={row().date} />
  }
  if (type === 'unread') {
    return <MessageThread.UnreadMarker class="thread-new" />
  }
  const row = () => props.row() as Extract<MessageThreadRow<Message>, { type: 'message' }>
  return (
    <MessageThread.Message
      class="thread-message"
      messageId={row().message.id}
      own={row().message.own}
      pending={row().message.pending}
      groupStart={row().groupStart}
      groupEnd={row().groupEnd}
    >
      <MessageThread.Author class="thread-author">{row().message.author}</MessageThread.Author>
      <MessageThread.Time class="thread-time" date={row().message.date} />
      <MessageThread.Body class="thread-body">{row().message.text}</MessageThread.Body>
    </MessageThread.Message>
  )
}
