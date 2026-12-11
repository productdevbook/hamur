import { Component, signal } from '@angular/core'
import { Presence } from '@hamur/ui-angular/presence'

@Component({
  selector: 'presence-example',
  imports: [Presence],
  template: `
    <div class="stack">
      <div class="actions">
        <button class="button" type="button" [attr.aria-expanded]="present()" (click)="toggle()">
          {{ present() ? 'Hide panel' : 'Show panel' }}
        </button>
      </div>
      <div hamurPresence class="presence-panel" [present]="present()">
        <p>Your changes are saved as a draft.</p>
      </div>
    </div>
  `,
})
export default class Example {
  readonly present = signal(false)

  toggle() {
    this.present.update((value) => !value)
  }
}
