import { Component } from '@angular/core'
import {
  MeterIndicator,
  MeterLabel,
  MeterRoot,
  MeterTrack,
  MeterValue,
} from '@hamur/ui-angular/meter'

@Component({
  selector: 'meter-format-example',
  imports: [MeterRoot, MeterLabel, MeterValue, MeterTrack, MeterIndicator],
  template: `
    <div class="stack">
      <div
        hamurMeterRoot
        class="range"
        aria-label="Room temperature"
        [value]="21"
        [min]="10"
        [max]="30"
        locale="en-US"
        [format]="celsius"
      >
        <div class="range-head">
          <span hamurMeterLabel>Room temperature</span>
          <span hamurMeterValue class="muted"></span>
        </div>
        <div hamurMeterTrack class="range-track">
          <div hamurMeterIndicator class="range-fill"></div>
        </div>
      </div>
      <div
        hamurMeterRoot
        class="range"
        aria-label="Budget spent"
        [value]="340"
        [max]="500"
        locale="en-US"
        [format]="dollars"
      >
        <div class="range-head">
          <span hamurMeterLabel>Budget spent</span>
          <span hamurMeterValue class="muted"></span>
        </div>
        <div hamurMeterTrack class="range-track">
          <div hamurMeterIndicator class="range-fill"></div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  celsius: Intl.NumberFormatOptions = { style: 'unit', unit: 'celsius' }
  dollars: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }
}
