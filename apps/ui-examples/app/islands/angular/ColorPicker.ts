import { Component } from '@angular/core'
import { ColorPicker } from '@hamur/ui-angular/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-angular/color-swatch-picker'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'color-picker-example',
  imports: [Field, ColorPicker, ColorSwatchPicker],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Accent color</label>
      <div hamurColorPickerRoot class="color-picker-row" defaultValue="#6699cc">
        <button hamurColorPickerTrigger class="button color-picker-trigger">
          <div hamurColorPickerSwatch class="color-swatch"></div>
        </button>
        <span hamurColorPickerValue class="color-picker-value"></span>
        <ng-template hamurColorPickerPortal>
          <div hamurColorPickerPositioner [sideOffset]="8">
            <div hamurColorPickerPopup class="popover color-picker-popup">
              <div hamurColorPickerArea class="color-picker-area">
                <div hamurColorPickerAreaThumb class="color-picker-thumb"></div>
              </div>
              <div hamurColorPickerChannelSlider channel="hue" class="color-picker-slider">
                <div hamurColorPickerChannelSliderThumb class="color-picker-thumb"></div>
              </div>
              <div
                hamurColorPickerChannelSlider
                channel="alpha"
                class="color-picker-slider color-picker-alpha"
              >
                <div hamurColorPickerChannelSliderThumb class="color-picker-thumb"></div>
              </div>
              <input hamurColorPickerInput class="input color-picker-input" />
              <div hamurColorSwatchPickerRoot class="color-swatch-picker" aria-label="Presets">
                @for (color of presets; track color) {
                  <span
                    hamurColorSwatchPickerItem
                    [value]="color"
                    class="color-swatch-picker-item"
                  ></span>
                }
              </div>
              <button hamurColorPickerClose class="button">Done</button>
            </div>
          </div>
        </ng-template>
      </div>
    </div>
  `,
})
export default class Example {
  presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']
}
