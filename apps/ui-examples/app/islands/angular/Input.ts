import { Component, signal } from '@angular/core'
import { Input } from '@hamur/ui-angular/input'

@Component({
  selector: 'input-example',
  imports: [Input],
  template: `
    <div class="stack">
      <input
        hamurInput
        class="input"
        aria-label="Name"
        placeholder="Your name"
        (valueChange)="setValue($event.value)"
      />
      <input hamurInput class="input" aria-label="Disabled" placeholder="Disabled" disabled />
      <p class="muted">You typed: {{ value() }}</p>
    </div>
  `,
})
export default class Example {
  value = signal('')

  setValue(next: string | number | readonly string[]) {
    this.value.set(String(next))
  }
}
