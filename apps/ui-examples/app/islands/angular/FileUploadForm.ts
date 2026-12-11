import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { FileUpload } from '@hamur/ui-angular/file-upload'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'file-upload-form-example',
  imports: [Form, Field, FileUpload],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="resume" class="field">
        <label hamurFieldLabel class="file-upload-label">Résumé</label>
        <div hamurFileUploadRoot class="file-upload" accept=".pdf,application/pdf" required>
          <div hamurFileUploadDropzone class="file-upload-dropzone">
            Drop your résumé here or click to choose it
          </div>
          <ul hamurFileUploadList #list="hamurFileUploadList" class="file-upload-list">
            @for (file of list.files(); track file) {
              <li hamurFileUploadItem [file]="file" class="file-upload-item">
                <span hamurFileUploadItemName class="file-upload-name"></span>
                <span hamurFileUploadItemSize class="file-upload-size"></span>
                <button hamurFileUploadItemRemove class="file-upload-remove">
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </li>
            }
          </ul>
          <ul hamurFileUploadList rejected #rejected="hamurFileUploadList" class="file-upload-list">
            @for (file of rejected.files(); track file) {
              <li hamurFileUploadItem [file]="file" class="file-upload-item">
                <span hamurFileUploadItemName class="file-upload-name"></span>
                <span hamurFileUploadItemError class="file-upload-error"></span>
              </li>
            }
          </ul>
        </div>
        <p hamurFieldDescription class="muted">One PDF.</p>
        <div hamurFieldError class="error" match="valueMissing">
          Attach your résumé before you send.
        </div>
      </div>
      <button class="button" type="submit">Send</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set(
      [...new FormData(form)]
        .map(([key, value]) => `${key}=${value instanceof File ? value.name : value}`)
        .join('&'),
    )
  }
}
