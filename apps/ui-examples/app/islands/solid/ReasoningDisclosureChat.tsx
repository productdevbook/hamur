import { createSignal, For, onCleanup, Show } from 'solid-js'
import { Log } from '@hamur/ui-solid/log'
import type { LogRootActions } from '@hamur/ui-solid/log'
import { ReasoningDisclosure } from '@hamur/ui-solid/reasoning-disclosure'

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
  // Each message is a signal of its own, so <For> keeps its element while it streams.
  const [messages, setMessages] = createSignal(initial.map((message) => createSignal(message)))
  const [draft, setDraft] = createSignal('')
  const logActions: { current: LogRootActions | null } = { current: null }
  const timers = new Set<ReturnType<typeof setInterval>>()
  let count = initial.length
  onCleanup(() => timers.forEach(clearInterval))

  function send(event: SubmitEvent) {
    event.preventDefault()
    const text = draft().trim()
    if (!text) return
    const sent = ++count
    const id = ++count
    const [answer, setAnswer] = createSignal<Message>({
      id,
      text: '',
      status: 'running',
      steps: [],
      pending: true,
    })
    setDraft('')
    setMessages([
      ...messages(),
      createSignal<Message>({ id: sent, text, own: true }),
      [answer, setAnswer],
    ])
    logActions.current?.scrollToEnd()
    const timer = setInterval(() => {
      setAnswer(next(answer()))
      if (!answer().pending) {
        clearInterval(timer)
        timers.delete(timer)
      }
    }, 300)
    timers.add(timer)
  }

  return (
    <div class="stack">
      <Log.Root class="reasoning-log" actionsRef={logActions}>
        <Log.Viewport class="reasoning-thread" aria-label="Conversation">
          <Log.Content class="reasoning-messages">
            <For each={messages()}>
              {([message]) => (
                <Log.Item
                  class="reasoning-message"
                  data-own={message().own ? '' : undefined}
                  pending={message().pending}
                  announce={!message().own}
                >
                  <Show when={message().status}>
                    <ReasoningDisclosure.Root
                      class="reasoning-box"
                      status={message().status}
                      duration={message().duration}
                    >
                      <ReasoningDisclosure.Trigger class="reasoning-trigger">
                        <span class="reasoning-label">
                          {message().status === 'running' ? 'Searching the tests' : 'Searched for'}
                        </span>{' '}
                        <ReasoningDisclosure.Time class="reasoning-time" />
                      </ReasoningDisclosure.Trigger>
                      <ReasoningDisclosure.Panel class="reasoning-panel" hiddenUntilFound>
                        <ReasoningDisclosure.Viewport class="reasoning-viewport">
                          <For each={message().steps}>
                            {(step) => <p class="reasoning-step">{step}</p>}
                          </For>
                        </ReasoningDisclosure.Viewport>
                      </ReasoningDisclosure.Panel>
                    </ReasoningDisclosure.Root>
                  </Show>
                  <span>{message().text}</span>
                </Log.Item>
              )}
            </For>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd class="button reasoning-jump" />
        <Log.Status />
      </Log.Root>
      <form class="row reasoning-composer" onSubmit={send}>
        <input
          class="reasoning-input"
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
