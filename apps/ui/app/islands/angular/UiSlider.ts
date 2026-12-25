import { Component } from '@angular/core'
import { Slider } from '@hamur/ui/angular/slider/slider'

@Component({
  selector: 'ui-slider-demo',
  imports: [Slider],
  template: `
    <div class="w-60 max-w-full">
      <div uiSlider [defaultValue]="[75]" [max]="100" [step]="1" aria-label="Volume"></div>
    </div>
  `,
})
export default class Example {}
