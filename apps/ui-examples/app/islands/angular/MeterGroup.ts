import { Component, signal } from '@angular/core'
import { MeterGroup } from '@hamur/ui-angular/meter-group'

@Component({
  selector: 'meter-group-example',
  imports: [MeterGroup],
  template: `
    <div class="stack">
      <div hamurMeterGroupRoot class="range" [value]="value()">
        <div class="range-head">
          <span hamurMeterGroupLabel>Storage used</span>
          <span hamurMeterGroupValue class="muted"></span>
        </div>
        <div hamurMeterGroupTrack class="range-track range-group-track">
          @for (kind of kinds; track kind; let index = $index) {
            <div hamurMeterGroupIndicator class="range-group-fill" [index]="index"></div>
          }
        </div>
        <div class="range-group-legend">
          @for (kind of kinds; track kind; let index = $index) {
            <div hamurMeterGroupItem class="range-group-item" [index]="index">
              <span hamurMeterGroupItemLabel>{{ kind }}</span>
              <span hamurMeterGroupItemValue class="muted"></span>
            </div>
          }
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="changePhotos(-10)">Delete photos</button>
        <button type="button" class="button" (click)="changePhotos(10)">Import photos</button>
      </div>
    </div>
  `,
})
export default class Example {
  kinds = ['Apps', 'Photos', 'System']
  value = signal([20, 35, 12])
  changePhotos = (by: number) =>
    this.value.update(([apps, photos, system]) => [
      apps,
      Math.max(0, Math.min(100 - apps - system, photos + by)),
      system,
    ])
}
