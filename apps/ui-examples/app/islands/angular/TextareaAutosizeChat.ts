import { Component, signal } from '@angular/core'
import { TextareaAutosize } from '@hamur/ui-angular/textarea-autosize'

@Component({
  selector: 'textarea-autosize-chat-example',
  imports: [TextareaAutosize],
  template: `
    <div class="stack">
      <div class="textarea-autosize-chat">
        <ul #list class="textarea-autosize-chat-list" aria-label="Messages">
          @for (message of messages(); track $index) {
            <li class="textarea-autosize-chat-message">{{ message }}</li>
          }
        </ul>
        <div class="textarea-autosize-chat-composer">
          <textarea
            hamurTextareaAutosize
            class="textarea-autosize"
            aria-label="Message"
            placeholder="Write a message"
            [value]="draft()"
            [maxRows]="4"
            (valueChange)="setDraft($event.value)"
            (heightChange)="onHeightChange($event, list)"
          ></textarea>
          <button class="button" type="button" (click)="send(list)">Send</button>
        </div>
      </div>
      <p class="muted textarea-autosize-height">Composer height: {{ height() }} px</p>
    </div>
  `,
})
export default class Example {
  messages = signal(['Is the build green?', 'Yes, all three browsers.'])
  draft = signal('')
  height = signal(0)

  onHeightChange(next: number, list: HTMLUListElement) {
    this.height.set(Math.round(next))
    list.scrollTo({ top: list.scrollHeight })
  }

  send(list: HTMLUListElement) {
    const draft = this.draft()
    if (!draft.trim()) return
    this.messages.update((messages) => [...messages, draft])
    this.draft.set('')
    requestAnimationFrame(() => list.scrollTo({ top: list.scrollHeight }))
  }

  setDraft(next: string | number | readonly string[]) {
    this.draft.set(String(next))
  }
}
