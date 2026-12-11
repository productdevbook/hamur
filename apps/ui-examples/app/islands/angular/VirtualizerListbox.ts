import { Component, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'
import { Virtualizer, VirtualizerItem } from '@hamur/ui-angular/virtualizer'

const words = ['Amber', 'Cedar', 'Fern', 'Jade', 'Moss', 'Pearl', 'Sage', 'Zinc']

@Component({
  selector: 'virtualizer-listbox-example',
  imports: [Listbox, Virtualizer, VirtualizerItem],
  template: `
    <div class="field">
      <div id="virtualizer-listbox-label" class="listbox-label">5,000 colors</div>
      <div
        hamurListboxRoot
        class="listbox virtualizer-listbox"
        aria-labelledby="virtualizer-listbox-label"
        [items]="options"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <div
          hamurVirtualizer
          class="virtualizer-listbox-scroller"
          style="height: 260px"
          [itemHeight]="32"
        >
          <ng-template hamurVirtualizerItem let-option>
            <div hamurListboxItem [value]="option" [label]="option" class="listbox-item">
              <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
              <div hamurListboxItemText class="listbox-item-text">{{ option }}</div>
            </div>
          </ng-template>
        </div>
      </div>
      <p class="muted">Selected: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  options = Array.from(
    { length: 5000 },
    (_, index) =>
      `${words[Math.floor((index * words.length) / 5000)]} ${String(index + 1).padStart(4, '0')}`,
  )
  value = signal<string | null>(null)
}
