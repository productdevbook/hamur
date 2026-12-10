import { Component, type OnDestroy, type OnInit, signal } from '@angular/core'
import { Progress } from '@hamur/ui/angular/progress/progress'

@Component({
  selector: 'ui-progress-demo',
  imports: [Progress],
  template: `<div uiProgress [value]="progress()" class="w-60" aria-label="Upload progress"></div>`,
})
export default class Example implements OnInit, OnDestroy {
  readonly progress = signal(13)
  private timer: ReturnType<typeof setTimeout> | undefined

  ngOnInit() {
    this.timer = setTimeout(() => this.progress.set(66), 500)
  }

  ngOnDestroy() {
    clearTimeout(this.timer)
  }
}
