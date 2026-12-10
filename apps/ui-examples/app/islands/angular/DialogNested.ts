import { Component } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'

@Component({
  selector: 'dialog-nested-example',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot>
      <button hamurDialogTrigger class="button">View notifications</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog dialog-stacked">
          <div class="dialog-intro">
            <h2 hamurDialogTitle class="dialog-title">Notifications</h2>
            <p hamurDialogDescription class="muted">You are all caught up. Good job!</p>
          </div>
          <div class="actions start">
            <ng-container hamurDialogRoot>
              <button hamurDialogTrigger class="button">Customize</button>
              <ng-template hamurDialogPortal>
                <div hamurDialogPopup class="dialog dialog-stacked">
                  <div class="dialog-intro">
                    <h2 hamurDialogTitle class="dialog-title">Customize notifications</h2>
                    <p hamurDialogDescription class="muted">Review your settings here.</p>
                  </div>
                  <div class="actions">
                    <button hamurDialogClose class="button">Close</button>
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
