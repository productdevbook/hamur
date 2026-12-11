import { Component } from '@angular/core'
import { AlertDialog } from '@hamur/ui-angular/alert-dialog'

@Component({
  selector: 'alert-dialog-example',
  imports: [AlertDialog],
  template: `
    <ng-container hamurAlertDialogRoot>
      <button hamurAlertDialogTrigger class="button danger">Delete project</button>
      <ng-template hamurAlertDialogPortal>
        <div hamurAlertDialogBackdrop class="backdrop"></div>
        <div hamurAlertDialogPopup class="dialog">
          <h2 hamurAlertDialogTitle class="dialog-title">Delete this project?</h2>
          <p hamurAlertDialogDescription class="muted">
            All of its files and settings will be removed for everyone.
          </p>
          <div class="actions">
            <button hamurAlertDialogClose class="button">Cancel</button>
            <button hamurAlertDialogClose class="button danger">Delete</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
