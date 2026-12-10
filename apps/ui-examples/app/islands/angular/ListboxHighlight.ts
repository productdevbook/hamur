import { Component, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-highlight-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-color-label" class="listbox-label">Color</div>
      <div
        hamurListboxRoot
        class="listbox"
        aria-labelledby="listbox-color-label"
        [highlightedValue]="highlighted()"
        (highlightChange)="highlighted.set($event)"
      >
        @for (color of colors; track color.value) {
          <div hamurListboxItem [value]="color.value" class="listbox-item">
            <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
            <div hamurListboxItemText class="listbox-item-text">{{ color.label }}</div>
          </div>
        }
      </div>
      <p class="muted">Highlighted: {{ highlighted() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  colors = [
    { value: 'red', label: 'Red' },
    { value: 'green', label: 'Green' },
    { value: 'blue', label: 'Blue' },
    { value: 'yellow', label: 'Yellow' },
  ]
  highlighted = signal<string | null>(null)
}
