import { Component, InjectionToken, inject } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'

// Counted per application, so the server and the hydrating client give the same ids.
const IDS = new InjectionToken('DialogFocusManagementIds', {
  providedIn: 'root',
  factory: () => ({ count: 0 }),
})

@Component({
  selector: 'dialog-focus-management-example',
  imports: [Dialog],
  template: `
    <div class="button-row">
      <ng-container hamurDialogRoot>
        <button hamurDialogTrigger class="button">Open feedback</button>
        <ng-template hamurDialogPortal>
          <div hamurDialogBackdrop class="backdrop"></div>
          <div
            hamurDialogPopup
            class="dialog"
            [initialFocus]="initialFocus"
            [finalFocus]="finalFocus"
          >
            <div class="dialog-intro">
              <h2 hamurDialogTitle class="dialog-title">Feedback form</h2>
              <p hamurDialogDescription class="muted">Your feedback means a lot to us.</p>
            </div>
            <div class="dialog-fields">
              <div class="field">
                <label [for]="nameId">Full name</label>
                <input [id]="nameId" placeholder="Enter your name" class="input" />
              </div>
              <div class="field">
                <label [for]="feedbackId">Feedback</label>
                <input
                  [id]="feedbackId"
                  #initialFocus
                  required
                  placeholder="Enter your feedback"
                  class="input"
                />
              </div>
            </div>
            <div class="actions">
              <button hamurDialogClose class="button">Close</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <button #finalFocus type="button" class="button">Final focus</button>
    </div>
  `,
})
export default class Example {
  private readonly id = `feedback-${++inject(IDS).count}`
  readonly nameId = `${this.id}-name`
  readonly feedbackId = `${this.id}-feedback`
}
