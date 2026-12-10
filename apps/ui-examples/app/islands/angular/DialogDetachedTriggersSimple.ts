import { Component } from '@angular/core'
import { Dialog, createDialogHandle } from '@hamur/ui-angular/dialog'

const demoDialog = createDialogHandle()

@Component({
  selector: 'dialog-detached-triggers-simple-example',
  imports: [Dialog],
  template: `
    <button hamurDialogTrigger class="button" [handle]="demoDialog">View notifications</button>

    <ng-container hamurDialogRoot [handle]="demoDialog">
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog">
          <div class="dialog-intro">
            <h2 hamurDialogTitle class="dialog-title">Notifications</h2>
            <p hamurDialogDescription class="muted">You are all caught up. Good job!</p>
          </div>
          <div class="actions">
            <button hamurDialogClose class="button">Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly demoDialog = demoDialog
}
