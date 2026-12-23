import * as React from 'react'
import { Log } from '@hamur/ui-react/log'
import type { LogRootActions } from '@hamur/ui-react/log'

interface Message {
  id: number
  author: string
  text: string
  own?: boolean
  pending?: boolean
}

const HISTORY = 20
const earlier = [
  'The preview is up.',
  'I will check it after lunch.',
  'The upload test failed once, then passed.',
  'I opened an issue for it.',
]
const reply = 'Looks good. I read the diff and left two small comments on the upload step.'
const older = (first: number, last: number): Message[] =>
  Array.from({ length: last - first + 1 }, (_, index) => ({
    id: first + index,
    author: 'Grace',
    text: earlier[(first + index) % earlier.length],
  }))

export default function LogChatExample() {
  const [messages, setMessages] = React.useState<Message[]>(() => [
    { id: HISTORY + 1, author: 'Grace', text: 'Did the nightly build pass?' },
    { id: HISTORY + 2, author: 'You', text: 'Yes, all green.', own: true },
  ])
  const [draft, setDraft] = React.useState('')
  const logActions = React.useRef<LogRootActions | null>(null)
  const next = React.useRef(HISTORY + 3)
  const timers = React.useRef(new Set<ReturnType<typeof setInterval>>())
  React.useEffect(() => {
    const running = timers.current
    return () => running.forEach(clearInterval)
  }, [])
  const first = messages[0].id

  function loadEarlier() {
    if (first > 1) setMessages([...older(Math.max(1, first - 5), first - 1), ...messages])
  }

  function send(event: React.FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    const sent = next.current++
    const answer = next.current++
    setDraft('')
    setMessages((current) => [
      ...current,
      { id: sent, author: 'You', text, own: true },
      { id: answer, author: 'Grace', text: '', pending: true },
    ])
    logActions.current?.scrollToEnd()
    const words = reply.split(' ')
    let count = 0
    const timer = setInterval(() => {
      count += 1
      const done = count === words.length
      setMessages((current) =>
        current.map((message) =>
          message.id === answer
            ? { ...message, text: words.slice(0, count).join(' '), pending: !done }
            : message,
        ),
      )
      if (done) {
        clearInterval(timer)
        timers.current.delete(timer)
      }
    }, 80)
    timers.current.add(timer)
  }

  return (
    <div className="stack">
      <button type="button" className="button" aria-disabled={first === 1} onClick={loadEarlier}>
        Load earlier messages
      </button>
      <Log.Root className="log-box" actionsRef={logActions}>
        <Log.Viewport className="log-viewport log-chat" aria-label="Conversation">
          <Log.Content className="log-messages">
            {messages.map((message) => (
              <Log.Item
                key={message.id}
                className="log-message"
                data-own={message.own ? '' : undefined}
                pending={message.pending}
                announce={!message.own}
              >
                <span className="log-author">{message.author}</span>
                <span>{message.text}</span>
              </Log.Item>
            ))}
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd className="button log-jump" />
        <Log.Status />
      </Log.Root>
      <form className="row log-composer" onSubmit={send}>
        <input
          className="log-input"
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
