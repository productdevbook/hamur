import { Component, computed, signal } from '@angular/core'
import { ColorSwatchPicker } from '@hamur/ui-angular/color-swatch-picker'

@Component({
  selector: 'color-swatch-picker-grid-example',
  imports: [ColorSwatchPicker],
  template: `
    <div class="field">
      <span id="color-series-label" class="color-swatch-picker-label">Series color</span>
      <div
        hamurColorSwatchPickerRoot
        class="color-swatch-picker color-swatch-picker-grid"
        aria-labelledby="color-series-label"
        [value]="value()"
        [loopFocus]="false"
        (valueChange)="value.set($event.value)"
      >
        @for (c of palette; track c.value) {
          <span
            hamurColorSwatchPickerItem
            [value]="c.value"
            [attr.aria-label]="c.name"
            [disabled]="c.name === 'Yellow'"
            class="color-swatch-picker-item"
          ></span>
        }
      </div>
      <p class="muted">
        Selected: {{ color() ? color()!.name + ' (' + color()!.value + ')' : 'none' }}
      </p>
      <p class="muted">Yellow is unavailable: the arrow keys skip it and stop at the ends.</p>
    </div>
  `,
})
export default class Example {
  palette = [
    { name: 'Red', value: '#e5484d' },
    { name: 'Orange', value: '#f76b15' },
    { name: 'Yellow', value: '#ffe629' },
    { name: 'Lime', value: '#bdee63' },
    { name: 'Green', value: '#46a758' },
    { name: 'Teal', value: '#12a594' },
    { name: 'Cyan', value: '#05a2c2' },
    { name: 'Blue', value: '#0090ff' },
    { name: 'Indigo', value: '#3e63dd' },
    { name: 'Purple', value: '#8e4ec6' },
    { name: 'Pink', value: '#d6409f' },
    { name: 'Gray', value: '#8b8d98' },
  ]
  value = signal<string | null>('#0090ff')
  color = computed(() => this.palette.find((c) => c.value === this.value()))
}
