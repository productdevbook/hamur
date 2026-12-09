import { Component } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'

@Component({
  selector: 'dialog-example',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot>
      <button hamurDialogTrigger class="button">Open dialog</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog">
          <h2 hamurDialogTitle class="dialog-title">Discard draft?</h2>
          <p hamurDialogDescription class="muted">
            Your changes will be lost. This cannot be undone.
          </p>
          <div class="actions">
            <button hamurDialogClose class="button">Keep editing</button>
            <button hamurDialogClose class="button danger">Discard</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class Example {}
