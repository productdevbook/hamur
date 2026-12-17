import { Component, signal } from '@angular/core'
import {
  PromptInput,
  PromptInputInput,
  PromptInputSubmit,
} from '@hamur/ui/angular/prompt-input/prompt-input'

@Component({
  selector: 'ui-prompt-input-demo',
  imports: [PromptInput, PromptInputInput, PromptInputSubmit],
  template: `
    <div class="flex w-md max-w-full flex-col gap-2">
      <form uiPromptInput [submitAction]="submitAction">
        <textarea uiPromptInputInput aria-label="Message" placeholder="Ask anything"></textarea>
        <button uiPromptInputSubmit></button>
      </form>
      <p class="text-sm text-muted-foreground" aria-live="polite">
        {{ sent() ? 'Sent: ' + sent() : 'Press Enter to send, Shift+Enter for a new line.' }}
      </p>
    </div>
  `,
})
export default class Example {
  readonly sent = signal<string | null>(null)
  readonly submitAction = async (message: { text: string }) => {
    this.sent.set(message.text)
  }
}
