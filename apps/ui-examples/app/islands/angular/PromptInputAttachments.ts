import { Component, signal } from '@angular/core'
import { FileUpload } from '@hamur/ui-angular/file-upload'
import { PromptInput } from '@hamur/ui-angular/prompt-input'

@Component({
  selector: 'prompt-input-attachments-example',
  imports: [FileUpload, PromptInput],
  template: `
    <div class="stack">
      <form
        hamurPromptInputRoot
        class="prompt-input prompt-input-attachments"
        submitMode="mod-enter"
        [onSubmit]="onSubmit"
      >
        <div hamurFileUploadRoot class="prompt-input-files" multiple>
          <ul hamurFileUploadList #list="hamurFileUploadList" class="prompt-input-file-list">
            @for (file of list.files(); track file) {
              <li hamurFileUploadItem [file]="file" class="prompt-input-file">
                <span hamurFileUploadItemName class="prompt-input-file-name"></span>
                <button hamurFileUploadItemRemove class="prompt-input-file-remove">
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </li>
            }
          </ul>
          <button hamurFileUploadTrigger class="button">Attach</button>
        </div>
        <textarea
          hamurPromptInputInput
          class="prompt-input-field"
          aria-label="Message"
          placeholder="Describe the files"
        ></textarea>
        <button hamurPromptInputSubmit class="button">Send</button>
      </form>
      <p class="muted">{{ last() === null ? 'Nothing sent yet' : 'Sent: ' + last() }}</p>
    </div>
  `,
})
export default class Example {
  last = signal<string | null>(null)
  onSubmit = (message: { text: string; files: File[] }) => {
    const names = message.files.map((file) => file.name).join(', ')
    this.last.set(`${message.text || '(no text)'}${names ? ` with ${names}` : ''}`)
  }
}
