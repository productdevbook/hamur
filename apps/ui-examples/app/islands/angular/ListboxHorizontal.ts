import { Component } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-horizontal-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-size-label" class="listbox-label">Size</div>
      <div
        hamurListboxRoot
        class="listbox listbox-horizontal"
        orientation="horizontal"
        defaultValue="M"
        aria-labelledby="listbox-size-label"
      >
        @for (size of sizes; track size) {
          <div hamurListboxItem [value]="size" class="listbox-chip">
            <div hamurListboxItemText>{{ size }}</div>
          </div>
        }
      </div>
      <p class="muted">The left and right arrow keys move focus; right to left mirrors them.</p>
    </div>
  `,
})
export default class Example {
  sizes = ['XS', 'S', 'M', 'L', 'XL']
}
