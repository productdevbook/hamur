import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { InlineCompletion } from '@hamur/ui-angular/inline-completion'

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
  selector: 'inline-completion-example',
  imports: [Field, InlineCompletion],
  template: `
    <div hamurFieldRoot name="reply" class="field inline-completion-box">
      <label hamurFieldLabel>Reply</label>
      <div hamurInlineCompletionRoot class="inline-completion" [suggestionAction]="suggestionAction">
        <textarea
          hamurInlineCompletionInput
          class="inline-completion-field"
          [minRows]="3"
          [maxRows]="8"
        ></textarea>
        <div hamurInlineCompletionGhost class="inline-completion-ghost"></div>
        <button hamurInlineCompletionAccept class="inline-completion-accept">Accept</button>
      </div>
      <p hamurFieldDescription class="muted">
        Start with “Thanks” or “Could”. Tab takes the suggestion, Ctrl or Cmd with → one word, Escape hides it.
      </p>
    </div>
  `,
})
export default class Example {
  suggestionAction = ({ value }: { value: string }) => complete(value)
}
