import { createSignal, For, onCleanup } from 'solid-js'
import { Log } from '@hamur/ui-solid/log'
import type { LogRootActions } from '@hamur/ui-solid/log'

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
const initial: Message[] = [
  { id: HISTORY + 1, author: 'Grace', text: 'Did the nightly build pass?' },
  { id: HISTORY + 2, author: 'You', text: 'Yes, all green.', own: true },
]

export default function LogChatExample() {
  const [messages, setMessages] = createSignal<Message[]>(initial)
  const [draft, setDraft] = createSignal('')
  const logActions: { current: LogRootActions | null } = { current: null }
  const timers = new Set<ReturnType<typeof setInterval>>()
  let next = HISTORY + 3
  onCleanup(() => timers.forEach(clearInterval))

  function loadEarlier() {
    const first = messages()[0].id
    if (first > 1) setMessages([...older(Math.max(1, first - 5), first - 1), ...messages()])
  }

  function send(event: SubmitEvent) {
    event.preventDefault()
    const text = draft().trim()
    if (!text) return
    const sent = next++
    const answer = next++
    setDraft('')
    // The reply keeps its identity while it streams, so <For> keeps its element.
    const [words, setWords] = createSignal('')
    const [pending, setPending] = createSignal(true)
    setMessages([
      ...messages(),
      { id: sent, author: 'You', text, own: true },
      {
        id: answer,
        author: 'Grace',
        get text() {
          return words()
        },
        get pending() {
          return pending()
        },
      },
    ])
    logActions.current?.scrollToEnd()
    const parts = reply.split(' ')
    let count = 0
    const timer = setInterval(() => {
      count += 1
      const done = count === parts.length
      setWords(parts.slice(0, count).join(' '))
      setPending(!done)
      if (done) {
        clearInterval(timer)
        timers.delete(timer)
      }
    }, 80)
    timers.add(timer)
  }

  return (
    <div class="stack">
      <button
        type="button"
        class="button"
        aria-disabled={messages()[0].id === 1 ? 'true' : undefined}
        onClick={loadEarlier}
      >
        Load earlier messages
      </button>
      <Log.Root class="log-box" actionsRef={logActions}>
        <Log.Viewport class="log-viewport log-chat" aria-label="Conversation">
          <Log.Content class="log-messages">
            <For each={messages()}>
              {(message) => (
                <Log.Item
                  class="log-message"
                  data-own={message.own ? '' : undefined}
                  pending={message.pending}
                  announce={!message.own}
                >
                  <span class="log-author">{message.author}</span>
                  <span>{message.text}</span>
                </Log.Item>
              )}
            </For>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd class="button log-jump" />
        <Log.Status />
      </Log.Root>
      <form class="row log-composer" onSubmit={send}>
        <input
          class="log-input"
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
