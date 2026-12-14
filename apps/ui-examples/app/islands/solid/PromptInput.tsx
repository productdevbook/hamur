import { For, createSignal } from 'solid-js'
import { PromptInput } from '@hamur/ui-solid/prompt-input'
import { play } from './_play'

const REPLY = 'The parts render no styles of their own, so the reply streams into your markup.'

interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
}

export default function PromptInputExample() {
  const [messages, setMessages] = createSignal<Message[]>([
    { id: 0, role: 'assistant', text: 'Ask me about the parts.' },
  ])
  const sent = () =>
    messages()
      .filter((message) => message.role === 'user')
      .map((message) => message.text)
  async function submitAction(message: { text: string }, details: { signal: AbortSignal }) {
    const id = Date.now()
    setMessages((list) => [
      ...list,
      { id, role: 'user', text: message.text },
      { id: id + 1, role: 'assistant', text: '' },
    ])
    for (const word of REPLY.split(' ')) {
      await new Promise((resolve) => setTimeout(resolve, 90))
      if (details.signal.aborted) return
      setMessages((list) =>
        list.map((entry) =>
          entry.id === id + 1 ? { ...entry, text: `${entry.text} ${word}`.trim() } : entry,
        ),
      )
    }
  }
  return (
    <div class="prompt-input-chat">
      <ul class="prompt-input-log" aria-label="Conversation">
        <For each={messages()}>
          {(message) => (
            <li class="prompt-input-message" data-role={message.role}>
              {message.text || '…'}
            </li>
          )}
        </For>
      </ul>
      <PromptInput.Root class="prompt-input" history={sent()} {...play('Root', { submitAction })}>
        <PromptInput.Input
          class="prompt-input-field"
          aria-label="Message"
          placeholder="Ask anything"
          maxRows={6}
          {...play('Input')}
        />
        <PromptInput.Submit class="prompt-input-submit" {...play('Submit')}>
          <svg class="prompt-input-send" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
          </svg>
          <svg class="prompt-input-stop" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="4" y="4" width="8" height="8" rx="1" />
          </svg>
        </PromptInput.Submit>
      </PromptInput.Root>
    </div>
  )
}
