import { Component, signal } from '@angular/core'
import { MeterIndicator, MeterLabel, MeterRoot, MeterTrack, MeterValue } from '@hamur/ui-angular/meter'

@Component({
  selector: 'meter-example',
  imports: [MeterRoot, MeterLabel, MeterValue, MeterTrack, MeterIndicator],
  template: `
    <div class="stack">
      <div hamurMeterRoot class="range" [value]="value()">
        <div class="range-head">
          <span hamurMeterLabel>Storage used</span>
          <span hamurMeterValue class="muted"></span>
        </div>
        <div hamurMeterTrack class="range-track">
          <div hamurMeterIndicator class="range-fill"></div>
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="change(-10)">Free 10</button>
        <button type="button" class="button" (click)="change(10)">Use 10</button>
      </div>
    </div>
  `,
})
export default class Example {
  value = signal(24)
  change = (by: number) => this.value.update((current) => Math.max(0, Math.min(100, current + by)))
}
