import { Component, signal } from '@angular/core'
import { TagsInput } from '@hamur/ui-angular/tags-input'

@Component({
  selector: 'tags-input-editable-example',
  imports: [TagsInput],
  template: `
    <div class="stack">
      <div
        hamurTagsInputRoot
        class="tags-input"
        [value]="emails()"
        editable
        (valueChange)="emails.set($event.value)"
      >
        <div hamurTagsInputList class="tags-input-list" aria-label="Recipients">
          @for (email of emails(); track $index) {
            <div hamurTagsInputTag [value]="email" class="tags-input-tag">
              <div hamurTagsInputTagContent class="tags-input-chip">
                <span hamurTagsInputTagText class="tags-input-text"></span>
                <input hamurTagsInputTagEditInput class="tags-input-edit" />
                <button hamurTagsInputTagRemove class="tags-input-remove">
                  <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>
            </div>
          }
        </div>
        <input
          hamurTagsInputInput
          class="tags-input-input"
          aria-label="Add a recipient"
          placeholder="Add a recipient"
        />
      </div>
      <p class="muted">
        Press Enter on a recipient, or double-click it, to edit it; Enter saves and Escape cancels.
      </p>
      <p class="muted">To: {{ emails().join(', ') || 'nobody' }}</p>
    </div>
  `,
})
export default class Example {
  emails = signal(['ada@example.com', 'grace@example.com'])
}
