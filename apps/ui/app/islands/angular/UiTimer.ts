import { Component } from '@angular/core'
import { Timer, TimerLabel, TimerTrigger, TimerValue } from '@hamur/ui/angular/timer/timer'

@Component({
  selector: 'ui-timer-demo',
  imports: [Timer, TimerLabel, TimerTrigger, TimerValue],
  template: `
    <div uiTimer duration="300000">
      <span uiTimerLabel>Time left to answer</span>
      <time uiTimerValue></time>
      <button uiTimerTrigger action="toggle"></button>
      <button uiTimerTrigger action="reset"></button>
    </div>
  `,
})
export default class Example {}
