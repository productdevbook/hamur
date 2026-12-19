import { Component, signal } from '@angular/core'
import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValue,
} from '@hamur/ui-angular/progress'

@Component({
  selector: 'progress-upload-example',
  imports: [ProgressRoot, ProgressLabel, ProgressValue, ProgressTrack, ProgressIndicator],
  template: `
    <div class="stack">
      <div hamurProgressRoot class="range" [value]="value()" aria-label="report.pdf">
        <div class="range-head">
          <span hamurProgressLabel>report.pdf</span>
          <span hamurProgressValue class="muted"></span>
        </div>
        <div hamurProgressTrack class="range-track">
          <div hamurProgressIndicator class="range-fill"></div>
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="press()">{{ action() }}</button>
      </div>
      <p class="muted" role="status">{{ status() }}</p>
    </div>
  `,
})
export default class Example {
  value = signal(0)
  running = signal(false)
  private timer: ReturnType<typeof setInterval> | undefined

  action = () =>
    this.running()
      ? 'Pause'
      : this.value() >= 100
        ? 'Restart'
        : this.value() > 0
          ? 'Resume'
          : 'Start'
  status = () =>
    this.value() >= 100
      ? 'Upload complete'
      : this.running()
        ? 'Uploading…'
        : this.value() > 0
          ? 'Paused'
          : 'Ready to upload'

  stop() {
    clearInterval(this.timer)
    this.running.set(false)
  }

  press() {
    if (this.running()) return this.stop()
    if (this.value() >= 100) this.value.set(0)
    this.running.set(true)
    this.timer = setInterval(() => {
      this.value.update((current) => Math.min(100, current + 10))
      if (this.value() >= 100) this.stop()
    }, 250)
  }

  ngOnDestroy() {
    clearInterval(this.timer)
  }
}
