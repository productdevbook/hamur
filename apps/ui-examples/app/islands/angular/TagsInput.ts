import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { TagsInput } from '@hamur/ui-angular/tags-input'

@Component({
  selector: 'tags-input-example',
  imports: [Field, TagsInput],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Topics</label>
      <div
        hamurTagsInputRoot
        class="tags-input"
        [value]="topics()"
        (valueChange)="topics.set($event.value)"
      >
        <div hamurTagsInputList class="tags-input-list">
          @for (topic of topics(); track topic) {
            <div hamurTagsInputTag [value]="topic" class="tags-input-tag">
              <div hamurTagsInputTagContent class="tags-input-chip">
                <span hamurTagsInputTagText class="tags-input-text"></span>
                <button hamurTagsInputTagRemove class="tags-input-remove">
                  <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>
            </div>
          }
        </div>
        <input hamurTagsInputInput class="tags-input-input" placeholder="Add a topic" />
        <button hamurTagsInputClear class="tags-input-clear" aria-label="Remove all topics">
          <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>
      <p hamurFieldDescription class="muted">Press Enter or type a comma to add a topic.</p>
    </div>
  `,
})
export default class Example {
  topics = signal(['react', 'vue', 'svelte'])
}
