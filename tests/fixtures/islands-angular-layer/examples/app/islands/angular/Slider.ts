import { Component } from "@angular/core"
import { Slider } from "@hamur/ui-angular/slider"

@Component({
  selector: "slider-example",
  imports: [Slider],
  template: `
    <div class="stack">
      <div hamurSliderRoot class="slider" [defaultValue]="30">
        <div class="slider-head">
          <div hamurSliderLabel>Volume</div>
          <output hamurSliderValue class="muted"></output>
        </div>
        <div hamurSliderControl class="slider-control">
          <div hamurSliderTrack class="slider-track">
            <div hamurSliderIndicator class="slider-indicator"></div>
            <div hamurSliderThumb class="slider-thumb" aria-label="Volume"></div>
          </div>
        </div>
      </div>
      <div hamurSliderRoot class="slider" [defaultValue]="[20, 60]" [minStepsBetweenValues]="5">
        <div class="slider-head">
          <div hamurSliderLabel>Price range</div>
          <output hamurSliderValue class="muted"></output>
        </div>
        <div hamurSliderControl class="slider-control">
          <div hamurSliderTrack class="slider-track">
            <div hamurSliderIndicator class="slider-indicator"></div>
            <div hamurSliderThumb class="slider-thumb" [index]="0" aria-label="Minimum price"></div>
            <div hamurSliderThumb class="slider-thumb" [index]="1" aria-label="Maximum price"></div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
