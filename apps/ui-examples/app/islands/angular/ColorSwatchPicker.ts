import { Component, computed, signal } from '@angular/core'
import { ColorSwatchPicker } from '@hamur/ui-angular/color-swatch-picker'

@Component({
  selector: 'color-swatch-picker-example',
  imports: [ColorSwatchPicker],
  template: `
    <div class="field">
      <span id="color-token-label" class="color-swatch-picker-label">Accent token</span>
      <div
        hamurColorSwatchPickerRoot
        class="color-swatch-picker"
        aria-labelledby="color-token-label"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        @for (t of tokens; track t.value) {
          <span
            hamurColorSwatchPickerItem
            [value]="t.value"
            [attr.aria-label]="t.name"
            class="color-swatch-picker-item"
          ></span>
        }
      </div>
      <p class="muted">
        Selected: {{ token() ? token()!.name + ' (' + token()!.value + ')' : 'none' }}
      </p>
    </div>
  `,
})
export default class Example {
  tokens = [
    { name: 'Danger', value: '#e5484d' },
    { name: 'Warning', value: '#f76b15' },
    { name: 'Caution', value: '#ffc53d' },
    { name: 'Success', value: '#46a758' },
    { name: 'Info', value: '#0090ff' },
    { name: 'Brand', value: '#8e4ec6' },
  ]
  value = signal<string | null>('#0090ff')
  token = computed(() => this.tokens.find((t) => t.value === this.value()))
}
