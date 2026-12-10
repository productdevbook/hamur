import { Component, signal } from '@angular/core'
import { Presence } from '@hamur/ui-angular/presence'

@Component({
  selector: 'presence-keep-mounted-example',
  imports: [Presence],
  template: `
    <div class="stack">
      <div class="actions">
        <button class="button" type="button" (click)="toggle()">
          {{ present() ? 'Hide panel' : 'Show panel' }}
        </button>
      </div>
      <div
        hamurPresence
        class="presence-panel"
        [present]="present()"
        [keepMounted]="true"
        (presentChangeComplete)="
          status.set($event ? 'Shown, animation finished' : 'Hidden, animation finished')
        "
      >
        <p>Your changes are saved as a draft.</p>
      </div>
      <p class="muted">{{ status() }}</p>
    </div>
  `,
})
export default class Example {
  readonly present = signal(false)
  readonly status = signal('No change yet')

  toggle() {
    this.present.update((value) => !value)
  }
}
