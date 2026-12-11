import { Component, signal } from '@angular/core'
import { Timer, type TimerValueChangeEvent } from '@hamur/ui-angular/timer'

@Component({
  selector: 'timer-extend-example',
  imports: [Timer],
  template: `
    <div class="stack">
      <div
        hamurTimerRoot
        class="timer"
        [duration]="120000"
        [autoStart]="true"
        [announce]="announce"
        [labels]="labels"
        (valueChange)="onValueChange($event)"
        (complete)="log.set('signed out')"
      >
        <span hamurTimerLabel class="timer-label">You will be signed out in</span>
        <time hamurTimerValue class="timer-value"></time>
        <div class="timer-controls">
          <button hamurTimerTrigger class="button" action="add">Add 1 minute</button>
        </div>
      </div>
      <p class="muted timer-log">last change {{ log() }}</p>
    </div>
  `,
})
export default class Example {
  announce = [60000]
  labels = { completed: 'You are signed out' }
  log = signal('none')

  onValueChange({ details }: TimerValueChangeEvent) {
    this.log.set(details.reason)
  }
}
