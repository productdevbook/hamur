import { Component, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-empty-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-results-label" class="listbox-label">Results</div>
      <div hamurListboxRoot class="listbox" aria-labelledby="listbox-results-label">
        <div hamurListboxEmpty class="listbox-empty">No results</div>
        @if (shown()) {
          @for (result of results; track result.value) {
            <div hamurListboxItem [value]="result.value" class="listbox-item">
              <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
              <div hamurListboxItemText class="listbox-item-text">{{ result.label }}</div>
            </div>
          }
        }
      </div>
      <button class="button" type="button" (click)="shown.set(!shown())">
        {{ shown() ? 'Remove items' : 'Add items' }}
      </button>
    </div>
  `,
})
export default class Example {
  results = [
    { value: 'report', label: 'Report.pdf' },
    { value: 'budget', label: 'Budget.xlsx' },
    { value: 'notes', label: 'Notes.txt' },
  ]
  shown = signal(false)
}
