import { Component, computed, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'

@Component({
  selector: 'checkbox-indeterminate-example',
  imports: [Checkbox],
  template: `
    <div class="stack">
      <div class="checkbox-tree">
        <label class="row">
          <span
            hamurCheckboxRoot
            aria-label="Select all"
            class="checkbox"
            [checked]="all()"
            [indeterminate]="mixed()"
            (checkedChange)="selected.set($event.checked ? files : [])"
          >
            <span hamurCheckboxIndicator class="checkbox-indicator">
              <span class="checkbox-check">✓</span>
              <span class="checkbox-dash">–</span>
            </span>
          </span>
          Select all
        </label>
        @for (file of files; track file) {
          <label class="row nested">
            <span
              hamurCheckboxRoot
              [attr.aria-label]="file"
              class="checkbox"
              [checked]="selected().includes(file)"
              (checkedChange)="toggle(file, $event.checked)"
            >
              <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
            </span>
            {{ file }}
          </label>
        }
      </div>
      <p class="muted">{{ selected().length }} of {{ files.length }} selected</p>
    </div>
  `,
})
export default class Example {
  files = ['report.pdf', 'budget.xlsx', 'notes.txt']
  selected = signal(['budget.xlsx'])
  all = computed(() => this.selected().length === this.files.length)
  mixed = computed(() => this.selected().length > 0 && !this.all())

  toggle(file: string, next: boolean) {
    this.selected.update((current) =>
      next ? [...current, file] : current.filter((name) => name !== file),
    )
  }
}
