import { Component, signal } from '@angular/core'
import { ProgressGroup } from '@hamur/ui-angular/progress-group'

@Component({
  selector: 'progress-group-indeterminate-example',
  imports: [ProgressGroup],
  template: `
    <div class="stack">
      <div hamurProgressGroupRoot class="range" [value]="value()">
        <div class="range-head">
          <span hamurProgressGroupLabel>Backing up</span>
          <span hamurProgressGroupValue class="muted"></span>
        </div>
        <div hamurProgressGroupTrack class="range-track range-group-track">
          @for (folder of folders; track folder; let index = $index) {
            <div hamurProgressGroupIndicator class="range-group-fill" [index]="index"></div>
          }
        </div>
        <div class="range-group-legend">
          @for (folder of folders; track folder; let index = $index) {
            <div hamurProgressGroupItem class="range-group-item" [index]="index">
              <span hamurProgressGroupItemLabel>{{ folder }}</span>
              <span hamurProgressGroupItemValue class="muted"></span>
            </div>
          }
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="value.set([30, 20])">Finish scanning</button>
        <button type="button" class="button" (click)="value.set(null)">Scan again</button>
      </div>
    </div>
  `,
})
export default class Example {
  folders = ['Photos', 'Documents']
  value = signal<number[] | null>(null)
}
