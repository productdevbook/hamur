import { Component, signal } from '@angular/core'
import { ColorPicker } from '@hamur/ui-angular/color-picker'
import { Toggle } from '@hamur/ui-angular/toggle'
import { ToggleGroup } from '@hamur/ui-angular/toggle-group'

type Format = 'hex' | 'rgb' | 'hsl'

@Component({
  selector: 'color-picker-channels-example',
  imports: [ColorPicker, Toggle, ToggleGroup],
  template: `
    <div
      hamurColorPickerRoot
      class="color-picker"
      aria-label="Text color"
      defaultValue="#6699cc"
      [format]="format()"
    >
      <div
        hamurToggleGroup
        class="toggle-group"
        aria-label="Format"
        [value]="[format()]"
        (valueChange)="setFormat($event.value)"
      >
        <button hamurToggle class="toggle" value="hex">Hex</button>
        <button hamurToggle class="toggle" value="rgb">RGB</button>
        <button hamurToggle class="toggle" value="hsl">HSL</button>
      </div>
      <div class="color-picker-channels">
        @for (item of channels; track item.channel) {
          <div class="color-picker-channel">
            <span aria-hidden="true">{{ item.short }}</span>
            <input hamurColorPickerChannelInput [channel]="item.channel" class="input" />
          </div>
        }
      </div>
      <div class="color-picker-row">
        <div hamurColorPickerSwatch class="color-swatch"></div>
        <input hamurColorPickerInput class="input color-picker-input" />
      </div>
    </div>
  `,
})
export default class Example {
  channels = [
    { channel: 'red', short: 'R' },
    { channel: 'green', short: 'G' },
    { channel: 'blue', short: 'B' },
  ] as const
  format = signal<Format>('hex')

  setFormat(next: readonly string[]) {
    this.format.set((next[0] as Format | undefined) ?? this.format())
  }
}
