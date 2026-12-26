import { Component } from '@angular/core'
import {
  InlineCompletion,
  InlineCompletionAccept,
  InlineCompletionGhost,
  InlineCompletionInput,
} from '@hamur/ui/angular/inline-completion/inline-completion'

@Component({
  selector: 'ui-inline-completion-demo',
  imports: [InlineCompletion, InlineCompletionAccept, InlineCompletionGhost, InlineCompletionInput],
  template: `
    <div class="w-80 max-w-full space-y-2 text-sm">
      <p class="font-medium">Reply</p>
      <div uiInlineCompletion [suggestionAction]="suggest">
        <textarea
          uiInlineCompletionInput
          aria-label="Reply"
          [minRows]="3"
          [maxRows]="6"
          placeholder="Start typing Thanks"
        ></textarea>
        <div uiInlineCompletionGhost></div>
        <button uiInlineCompletionAccept>Accept</button>
      </div>
    </div>
  `,
})
export default class Example {
  readonly suggest = ({ value }: { value: string }) => {
    const phrase = 'Thanks for sending the draft.'
    return value && phrase.toLowerCase().startsWith(value.toLowerCase())
      ? phrase.slice(value.length)
      : ''
  }
}
