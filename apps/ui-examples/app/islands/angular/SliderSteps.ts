import { Component } from '@angular/core'
import { Slider } from '@hamur/ui-angular/slider'

@Component({
  selector: 'slider-steps-example',
  imports: [Slider],
  template: `
    <div
      hamurSliderRoot
      class="slider"
      [defaultValue]="400"
      [min]="100"
      [max]="900"
      [step]="100"
      [largeStep]="200"
    >
      <div class="slider-head">
        <div hamurSliderLabel>Font weight</div>
        <output hamurSliderValue class="muted"></output>
      </div>
      <div hamurSliderControl class="slider-control">
        <div hamurSliderTrack class="slider-track">
          <div hamurSliderIndicator class="slider-indicator"></div>
          <div hamurSliderThumb class="slider-thumb"></div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
