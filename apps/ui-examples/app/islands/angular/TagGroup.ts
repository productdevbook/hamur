import { Component, signal } from '@angular/core'
import { TagGroup } from '@hamur/ui-angular/tag-group'

const initial = ['bug', 'docs', 'performance', 'good first issue']

@Component({
  selector: 'tag-group-example',
  imports: [TagGroup],
  template: `
    <div class="stack">
      <div hamurTagGroupRoot class="tag-group" aria-label="Labels" [onRemove]="onRemove">
        @for (label of labels(); track label) {
          <div hamurTagGroupTag [value]="label" class="tag-group-tag">
            <div hamurTagGroupTagContent class="tag-group-chip">
              <span hamurTagGroupTagText class="tag-group-text"></span>
              <button hamurTagGroupTagRemove class="tag-group-remove">
                <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>
          </div>
        }
        <div hamurTagGroupEmpty class="tag-group-empty">No labels.</div>
      </div>
      <div>
        <button type="button" class="button" (click)="labels.set(initial)">Reset labels</button>
      </div>
    </div>
  `,
})
export default class Example {
  initial = initial
  labels = signal(initial)
  onRemove = (values: string[]) =>
    this.labels.update((current) => current.filter((label) => !values.includes(label)))
}
