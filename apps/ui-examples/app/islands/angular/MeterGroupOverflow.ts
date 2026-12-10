import { Component, computed, signal } from '@angular/core'
import { MeterGroup } from '@hamur/ui-angular/meter-group'

@Component({
  selector: 'meter-group-overflow-example',
  imports: [MeterGroup],
  template: `
    <div class="stack">
      <div hamurMeterGroupRoot class="range" [value]="value()" [max]="2000" [format]="format">
        <div class="range-head">
          <span hamurMeterGroupLabel>Spent of $2,000</span>
          <span hamurMeterGroupValue class="muted range-group-value"></span>
        </div>
        <div hamurMeterGroupTrack class="range-track range-group-track">
          @for (category of categories; track category; let index = $index) {
            <div hamurMeterGroupIndicator class="range-group-fill" [index]="index"></div>
          }
        </div>
        <div class="range-group-legend">
          @for (category of categories; track category; let index = $index) {
            <div hamurMeterGroupItem class="range-group-item" [index]="index">
              <span hamurMeterGroupItemLabel>{{ category }}</span>
              <span hamurMeterGroupItemValue class="muted"></span>
            </div>
          }
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="travel.set(600)">Book a trip</button>
        <button type="button" class="button" (click)="travel.set(200)">Cancel the trip</button>
      </div>
    </div>
  `,
})
export default class Example {
  categories = ['Rent', 'Food', 'Travel']
  format: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }
  travel = signal(200)
  value = computed(() => [1200, 500, this.travel()])
}
