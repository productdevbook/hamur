import { Component, DestroyRef, inject, signal } from '@angular/core'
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
  selector: 'inline-completion-streaming-example',
  imports: [InlineCompletion],
  template: `
    <div
      hamurInlineCompletionRoot
      class="inline-completion inline-completion-box"
      [suggestion]="suggestion()"
      (suggestionChange)="take($event.suggestion)"
    >
      <textarea
        hamurInlineCompletionInput
        class="inline-completion-field"
        aria-label="Note"
        placeholder="Write a note"
        [minRows]="3"
        (input)="stream($any($event.target).value)"
      ></textarea>
      <div hamurInlineCompletionGhost class="inline-completion-ghost"></div>
      <button hamurInlineCompletionAccept class="inline-completion-accept">Accept</button>
    </div>
  `,
})
export default class Example {
  suggestion = signal('')
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer))
  }

  take(next: string) {
    clearTimeout(this.timer)
    this.suggestion.set(next)
  }

  stream(value: string) {
    clearTimeout(this.timer)
    const words = complete(value).match(/\s*\S+/g) ?? []
    let count = 0
    const step = () => {
      count += 1
      this.suggestion.set(words.slice(0, count).join(''))
      if (count < words.length) this.timer = setTimeout(step, 120)
    }
    if (words.length > 0) this.timer = setTimeout(step, 400)
  }
}
