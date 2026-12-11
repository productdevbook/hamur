import { Component, signal } from '@angular/core'
import { ColorPicker } from '@hamur/ui-angular/color-picker'

@Component({
  selector: 'color-picker-inline-example',
  imports: [ColorPicker],
  template: `
    <div class="stack">
      <div
        hamurColorPickerRoot
        class="color-picker"
        aria-label="Background"
        defaultValue="#6699cc"
        (valueCommitted)="committed.set($event.value)"
      >
        <div hamurColorPickerArea class="color-picker-area">
          <div hamurColorPickerAreaThumb class="color-picker-thumb"></div>
        </div>
        <div hamurColorPickerChannelSlider channel="hue" class="color-picker-slider">
          <div hamurColorPickerChannelSliderThumb class="color-picker-thumb"></div>
        </div>
        <div class="color-picker-row">
          <div hamurColorPickerSwatch class="color-swatch"></div>
          <input hamurColorPickerInput class="input color-picker-input" />
          <button hamurColorPickerEyeDropper class="button color-picker-eye-dropper">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M10.5 2.5l3 3M9 4l3 3-6.5 6.5H3v-3z" />
            </svg>
          </button>
        </div>
      </div>
      <p class="muted">Committed: {{ committed() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  committed = signal<string | null>('#6699cc')
}
