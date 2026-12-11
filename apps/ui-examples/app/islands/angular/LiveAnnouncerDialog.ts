import { Component, signal } from '@angular/core'
import { LiveAnnouncer, announce } from '@hamur/ui-angular/live-announcer'

@Component({
  selector: 'live-announcer-dialog-example',
  imports: [LiveAnnouncer],
  template: `
    <div class="stack">
      <button class="button" type="button" (click)="dialog.showModal()">Open dialog</button>
      <dialog #dialog class="la-dialog" aria-labelledby="la-dialog-title">
        <div hamurLiveAnnouncer></div>
        <h2 id="la-dialog-title" class="dialog-title">Draft</h2>
        <p class="muted">
          Announced: <span class="la-said">{{ said() }}</span>
        </p>
        <form method="dialog" class="actions">
          <button class="button" type="button" (click)="save()">Save draft</button>
          <button class="button">Close</button>
        </form>
      </dialog>
    </div>
  `,
})
export default class Example {
  readonly said = signal('Nothing yet')

  save() {
    announce('Draft saved')
    this.said.set('Draft saved')
  }
}
