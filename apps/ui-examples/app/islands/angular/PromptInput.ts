import { Component, computed, signal } from '@angular/core'
import { PromptInput } from '@hamur/ui-angular/prompt-input'

const REPLY = 'The parts render no styles of their own, so the reply streams into your markup.'

interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
}

@Component({
  selector: 'prompt-input-example',
  imports: [PromptInput],
  template: `
    <div class="prompt-input-chat">
      <ul class="prompt-input-log" aria-label="Conversation">
        @for (message of messages(); track message.id) {
          <li class="prompt-input-message" [attr.data-role]="message.role">
            {{ message.text || '…' }}
          </li>
        }
      </ul>
      <form
        hamurPromptInputRoot
        class="prompt-input"
        [history]="sent()"
        [submitAction]="submitAction"
      >
        <textarea
          hamurPromptInputInput
          class="prompt-input-field"
          aria-label="Message"
          placeholder="Ask anything"
          [maxRows]="6"
        ></textarea>
        <button hamurPromptInputSubmit class="prompt-input-submit">
          <svg class="prompt-input-send" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
          </svg>
          <svg class="prompt-input-stop" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="4" y="4" width="8" height="8" rx="1" />
          </svg>
        </button>
      </form>
    </div>
  `,
})
export default class Example {
  messages = signal<Message[]>([{ id: 0, role: 'assistant', text: 'Ask me about the parts.' }])
  sent = computed(() =>
    this.messages()
      .filter((message) => message.role === 'user')
      .map((message) => message.text),
  )
  submitAction = async (message: { text: string }, details: { signal: AbortSignal }) => {
    const id = Date.now()
    this.messages.update((list) => [
      ...list,
      { id, role: 'user', text: message.text },
      { id: id + 1, role: 'assistant', text: '' },
    ])
    for (const word of REPLY.split(' ')) {
      await new Promise((resolve) => setTimeout(resolve, 90))
      if (details.signal.aborted) return
      this.messages.update((list) =>
        list.map((entry) =>
          entry.id === id + 1 ? { ...entry, text: `${entry.text} ${word}`.trim() } : entry,
        ),
      )
    }
  }
}
