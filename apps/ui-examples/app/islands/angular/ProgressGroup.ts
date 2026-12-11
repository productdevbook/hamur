import { Component, signal } from '@angular/core'
import { ProgressGroup } from '@hamur/ui-angular/progress-group'

@Component({
  selector: 'progress-group-example',
  imports: [ProgressGroup],
  template: `
    <div class="stack">
      <div hamurProgressGroupRoot class="range" [value]="steps[step()]">
        <div class="range-head">
          <span hamurProgressGroupLabel>Publishing the video</span>
          <span hamurProgressGroupValue class="muted"></span>
        </div>
        <div hamurProgressGroupTrack class="range-track range-group-track">
          @for (stage of stages; track stage; let index = $index) {
            <div hamurProgressGroupIndicator class="range-group-fill" [index]="index"></div>
          }
        </div>
        <div class="range-group-legend">
          @for (stage of stages; track stage; let index = $index) {
            <div hamurProgressGroupItem class="range-group-item" [index]="index">
              <span hamurProgressGroupItemLabel>{{ stage }}</span>
              <span hamurProgressGroupItemValue class="muted"></span>
            </div>
          }
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="next()">Next step</button>
        <button type="button" class="button" (click)="step.set(0)">Reset</button>
      </div>
    </div>
  `,
})
export default class Example {
  stages = ['Upload', 'Process', 'Publish']
  steps = [
    [20, 0, 0],
    [40, 0, 0],
    [40, 20, 0],
    [40, 35, 0],
    [40, 35, 15],
    [40, 35, 25],
  ]
  step = signal(0)
  next = () => this.step.update((current) => Math.min(this.steps.length - 1, current + 1))
}
