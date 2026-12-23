import { Component, signal } from '@angular/core'
import { InlineCompletion } from '@hamur/ui-angular/inline-completion'
import { PromptInput } from '@hamur/ui-angular/prompt-input'

const PHRASES = [
  'Thanks for the update, I will take a look today.',
  'Thanks for your patience while we look into it.',
  'Could you send me the steps to reproduce it?',
  'Could we move the call to Thursday afternoon?',
  'I have attached the notes from our meeting.',
]

function complete(value: string) {
  const start = value.split(/(?<=[.?!\n])\s*/).at(-1) ?? ''
  if (!start) return ''
  const match = PHRASES.find((phrase) => phrase.toLowerCase().startsWith(start.toLowerCase()))
  return match ? match.slice(start.length) : ''
}

@Component({
  selector: 'inline-completion-prompt-input-example',
  imports: [InlineCompletion, PromptInput],
  template: `
    <div class="inline-completion-box">
      <div hamurInlineCompletionRoot class="inline-completion" [suggestionAction]="suggestionAction">
        <form hamurPromptInputRoot class="inline-completion-prompt" [onSubmit]="send">
          <textarea
            hamurPromptInputInput
            class="inline-completion-field"
            aria-label="Message"
            placeholder="Ask anything"
            [maxRows]="6"
          ></textarea>
          <button hamurPromptInputSubmit class="button">Send</button>
        </form>
        <div hamurInlineCompletionGhost class="inline-completion-ghost"></div>
        <button hamurInlineCompletionAccept class="inline-completion-accept">Accept</button>
      </div>
      <p class="muted">{{ sent() ? 'Sent: ' + sent() : hint }}</p>
    </div>
  `,
})
export default class Example {
  hint = 'Start with “Thanks” or “Could”. Tab takes the suggestion, Enter sends what is typed.'
  sent = signal('')
  suggestionAction = ({ value }: { value: string }) => complete(value)
  send = (message: { text: string }) => this.sent.set(message.text)
}
