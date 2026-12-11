import { Component, signal } from '@angular/core'
import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValue,
} from '@hamur/ui-angular/progress'

@Component({
  selector: 'progress-example',
  imports: [ProgressRoot, ProgressLabel, ProgressValue, ProgressTrack, ProgressIndicator],
  template: `
    <div class="stack">
      <div hamurProgressRoot class="range" [value]="value()">
        <div class="range-head">
          <span hamurProgressLabel>Uploading</span>
          <span hamurProgressValue class="muted"></span>
        </div>
        <div hamurProgressTrack class="range-track">
          <div hamurProgressIndicator class="range-fill"></div>
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="add()">Add 20</button>
        <button type="button" class="button" (click)="value.set(null)">Indeterminate</button>
        <button type="button" class="button" (click)="value.set(20)">Reset</button>
      </div>
    </div>
  `,
})
export default class Example {
  value = signal<number | null>(20)
  add = () => this.value.update((current) => Math.min(100, (current ?? 0) + 20))
}
