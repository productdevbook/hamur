import { Component } from '@angular/core'
import { Slider } from '@/components/ui/slider/slider'

@Component({
  selector: 'ui-slider-demo',
  imports: [Slider],
  template: `
    <div
      uiSlider
      [defaultValue]="[75]"
      [max]="100"
      [step]="1"
      class="w-[60%]"
      aria-label="Volume"
    ></div>
  `,
})
export class Example {}
