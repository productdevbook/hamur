import * as React from 'react'
import { Log } from '@hamur/ui-react/log'
import type { LogRootActions } from '@hamur/ui-react/log'
import { ReasoningDisclosure } from '@hamur/ui-react/reasoning-disclosure'

interface Message {
  id: number
  text: string
  own?: boolean
  pending?: boolean
  status?: 'running' | 'done'
  steps?: string[]
  duration?: number
}

const looked = [
  'Opening the upload test.',
  'It waits 500 ms for the server to answer.',
  'On the slow runner the answer takes longer.',
]
const reply = 'It depends on a fixed delay. Waiting for the response fixes it.'
const initial: Message[] = [
  { id: 1, text: 'Why is the upload test flaky?', own: true },
  { id: 2, text: reply, status: 'done', steps: looked, duration: 8000 },
]
const next = (message: Message): Message => {
  const steps = message.steps ?? []
  if (steps.length < looked.length) return { ...message, steps: looked.slice(0, steps.length + 1) }
  const words = reply.split(' ')
  const count = message.text ? message.text.split(' ').length + 1 : 1
  return {
    ...message,
    status: 'done',
    text: words.slice(0, count).join(' '),
    pending: count < words.length,
  }
}

export default function ReasoningDisclosureChatExample() {
  const [messages, setMessages] = React.useState(initial)
  const [draft, setDraft] = React.useState('')
  const logActions = React.useRef<LogRootActions | null>(null)
  const count = React.useRef(initial.length)
  const timers = React.useRef(new Set<ReturnType<typeof setInterval>>())
  React.useEffect(() => {
    const running = timers.current
    return () => running.forEach(clearInterval)
  }, [])

  function send(event: React.FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    const sent = ++count.current
    const id = ++count.current
    let answer: Message = { id, text: '', status: 'running', steps: [], pending: true }
    setDraft('')
    setMessages((current) => [...current, { id: sent, text, own: true }, answer])
    logActions.current?.scrollToEnd()
    const timer = setInterval(() => {
      answer = next(answer)
      const latest = answer
      setMessages((current) => current.map((message) => (message.id === id ? latest : message)))
      if (!latest.pending) {
        clearInterval(timer)
        timers.current.delete(timer)
      }
    }, 300)
    timers.current.add(timer)
  }

  return (
    <div className="stack">
      <Log.Root className="reasoning-log" actionsRef={logActions}>
        <Log.Viewport className="reasoning-thread" aria-label="Conversation">
          <Log.Content className="reasoning-messages">
            {messages.map((message) => (
              <Log.Item
                key={message.id}
                className="reasoning-message"
                data-own={message.own ? '' : undefined}
                pending={message.pending}
                announce={!message.own}
              >
                {message.status ? (
                  <ReasoningDisclosure.Root
                    className="reasoning-box"
                    status={message.status}
                    duration={message.duration}
                  >
                    <ReasoningDisclosure.Trigger className="reasoning-trigger">
                      <span className="reasoning-label">
                        {message.status === 'running' ? 'Searching the tests' : 'Searched for'}
                      </span>{' '}
                      <ReasoningDisclosure.Time className="reasoning-time" />
                    </ReasoningDisclosure.Trigger>
                    <ReasoningDisclosure.Panel className="reasoning-panel" hiddenUntilFound>
                      <ReasoningDisclosure.Viewport className="reasoning-viewport">
                        {message.steps?.map((step) => (
                          <p key={step} className="reasoning-step">
                            {step}
                          </p>
                        ))}
                      </ReasoningDisclosure.Viewport>
                    </ReasoningDisclosure.Panel>
                  </ReasoningDisclosure.Root>
                ) : null}
                <span>{message.text}</span>
              </Log.Item>
            ))}
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd className="button reasoning-jump" />
        <Log.Status />
      </Log.Root>
      <form className="row reasoning-composer" onSubmit={send}>
        <input
          className="reasoning-input"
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
