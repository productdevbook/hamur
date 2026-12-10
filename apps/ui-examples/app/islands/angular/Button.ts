import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui-angular/button'

@Component({
  selector: 'button-example',
  imports: [Button],
  template: `
    <div class="stack">
      <div class="row">
        <button hamurButton class="button" (click)="count.set(count() + 1)">Save changes</button>
        <button hamurButton class="button" disabled>Disabled</button>
        <button hamurButton class="button" disabled focusableWhenDisabled>Focusable</button>
      </div>
      <p class="muted">Saved {{ count() }} times</p>
    </div>
  `,
})
export default class Example {
  count = signal(0)
}
