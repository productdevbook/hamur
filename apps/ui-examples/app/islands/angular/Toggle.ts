import { Component, signal } from '@angular/core'
import { Toggle } from '@hamur/ui-angular/toggle'

@Component({
  selector: 'toggle-example',
  imports: [Toggle],
  template: `
    <div class="stack">
      <div class="row">
        <button
          hamurToggle
          class="toggle"
          aria-label="Bold"
          (pressedChange)="pressed.set($event.pressed)"
        >
          Bold
        </button>
        <button hamurToggle class="toggle" aria-label="Italic" disabled>Italic</button>
      </div>
      <p class="muted">Bold is {{ pressed() ? 'on' : 'off' }}</p>
    </div>
  `,
})
export default class Example {
  pressed = signal(false)
}
