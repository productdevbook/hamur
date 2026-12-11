import { Component } from '@angular/core'
import { Slider } from '@hamur/ui-angular/slider'

const MIN = 0
const MAX = 100
const MARKS = [0, 25, 50, 75, 100]

@Component({
  selector: 'slider-marks-example',
  imports: [Slider],
  template: `
    <div hamurSliderRoot class="slider" [defaultValue]="40" [min]="min" [max]="max">
      <div hamurSliderControl class="slider-control">
        <div hamurSliderTrack class="slider-track">
          <div hamurSliderIndicator class="slider-indicator"></div>
          @for (mark of marks; track mark) {
            <div aria-hidden="true" class="slider-mark" [style.left.%]="valueToPercent(mark)"></div>
          }
          <div hamurSliderThumb aria-label="Volume" class="slider-thumb"></div>
        </div>
      </div>
      <div class="slider-mark-labels" aria-hidden="true">
        @for (mark of marks; track mark) {
          <span class="slider-mark-label" [style.left.%]="valueToPercent(mark)">{{ mark }}</span>
        }
      </div>
    </div>
  `,
})
export default class Example {
  min = MIN
  max = MAX
  marks = MARKS

  valueToPercent(value: number) {
    return ((value - MIN) / (MAX - MIN)) * 100
  }
}
