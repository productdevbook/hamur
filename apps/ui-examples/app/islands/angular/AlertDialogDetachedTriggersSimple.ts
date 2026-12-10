import { Component } from '@angular/core'
import { AlertDialog, createAlertDialogHandle } from '@hamur/ui-angular/alert-dialog'

const demoAlertDialog = createAlertDialogHandle()

@Component({
  selector: 'alert-dialog-detached-triggers-simple-example',
  imports: [AlertDialog],
  template: `
    <button hamurAlertDialogTrigger class="button danger" [handle]="demoAlertDialog">
      Discard draft
    </button>

    <ng-container hamurAlertDialogRoot [handle]="demoAlertDialog">
      <ng-template hamurAlertDialogPortal>
        <div hamurAlertDialogBackdrop class="backdrop"></div>
        <div hamurAlertDialogPopup class="dialog">
          <div class="dialog-intro">
            <h2 hamurAlertDialogTitle class="dialog-title">Discard draft?</h2>
            <p hamurAlertDialogDescription class="muted">This action cannot be undone.</p>
          </div>
          <div class="actions">
            <button hamurAlertDialogClose class="button">Cancel</button>
            <button hamurAlertDialogClose class="button danger">Discard</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly demoAlertDialog = demoAlertDialog
}
