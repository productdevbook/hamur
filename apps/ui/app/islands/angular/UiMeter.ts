import { Component } from '@angular/core'
import { Meter, MeterLabel, MeterValue } from '@hamur/ui/angular/meter/meter'

@Component({
  selector: 'ui-meter-demo',
  imports: [Meter, MeterLabel, MeterValue],
  template: `
    <div uiMeter [value]="24" class="w-56">
      <span uiMeterLabel>Storage Used</span>
      <span uiMeterValue></span>
    </div>
  `,
})
export default class Example {}
