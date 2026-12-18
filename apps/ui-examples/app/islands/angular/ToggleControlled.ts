import { Component, signal } from '@angular/core'
import { Toggle } from '@hamur/ui-angular/toggle'

@Component({
  selector: 'toggle-controlled-example',
  imports: [Toggle],
  template: `
    <div class="stack">
      <div class="row">
        <button
          hamurToggle
          class="toggle"
          [pressed]="muted()"
          (pressedChange)="muted.set($event.pressed)"
        >
          Mute
        </button>
        <button class="button" type="button" (click)="muted.set(false)">Unmute</button>
      </div>
      <p class="muted">Notifications are {{ muted() ? 'muted' : 'on' }}</p>
    </div>
  `,
})
export default class Example {
  muted = signal(false)
}
