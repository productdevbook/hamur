import { Component, signal } from '@angular/core'
import { TagGroup } from '@hamur/ui-angular/tag-group'

@Component({
  selector: 'tag-group-filters-example',
  imports: [TagGroup],
  template: `
    <div class="stack">
      <div
        hamurTagGroupRoot
        class="tag-group"
        aria-label="Status"
        selectable
        multiple
        [value]="selected()"
        (valueChange)="selected.set($event.value)"
      >
        @for (status of statuses; track status.value) {
          <div
            hamurTagGroupTag
            [value]="status.value"
            [disabled]="status.disabled"
            class="tag-group-tag"
          >
            <div hamurTagGroupTagContent class="tag-group-chip">
              <span hamurTagGroupTagText class="tag-group-text">{{ status.label }}</span>
            </div>
          </div>
        }
      </div>
      <p class="muted">Showing: {{ selected().join(', ') || 'everything' }}</p>
    </div>
  `,
})
export default class Example {
  statuses = [
    { value: 'open', label: 'Open', disabled: false },
    { value: 'in-review', label: 'In review', disabled: false },
    { value: 'merged', label: 'Merged', disabled: false },
    { value: 'closed', label: 'Closed', disabled: false },
    { value: 'archived', label: 'Archived', disabled: true },
  ]
  selected = signal<string[]>(['open'])
}
