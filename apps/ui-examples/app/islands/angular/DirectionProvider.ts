import { Component } from '@angular/core'
import { DirectionProvider } from '@hamur/ui-angular/direction-provider'
import { Slider } from '@hamur/ui-angular/slider'

@Component({
  selector: 'direction-provider-example',
  imports: [DirectionProvider, Slider],
  template: `
    <ng-container hamurDirectionProvider direction="rtl">
      <div dir="rtl" class="stack">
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
        <p class="muted">ArrowLeft raises the value and the fill starts at the right edge.</p>
      </div>
    </ng-container>
  `,
})
export default class Example {}
