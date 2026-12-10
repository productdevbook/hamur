import { Component, signal } from '@angular/core'
import {
  AlertDialog,
  createAlertDialogHandle,
  type AlertDialogOpenChangeEvent,
} from '@hamur/ui-angular/alert-dialog'

type AlertPayload = { message: string }

const demoAlertDialog = createAlertDialogHandle<AlertPayload>()

@Component({
  selector: 'alert-dialog-detached-triggers-controlled-example',
  imports: [AlertDialog],
  template: `
    <div class="button-row">
      <button
        hamurAlertDialogTrigger
        class="button danger"
        [handle]="demoAlertDialog"
        id="alert-trigger-1"
        [payload]="{ message: 'Discard draft?' }"
      >
        Discard
      </button>
      <button
        hamurAlertDialogTrigger
        class="button danger"
        [handle]="demoAlertDialog"
        id="alert-trigger-2"
        [payload]="{ message: 'Delete project?' }"
      >
        Delete
      </button>
      <button
        hamurAlertDialogTrigger
        class="button"
        [handle]="demoAlertDialog"
        id="alert-trigger-3"
        [payload]="{ message: 'Sign out?' }"
      >
        Sign out
      </button>
      <button class="button" type="button" (click)="openProgrammatically()">
        Open programmatically
      </button>
    </div>

    <ng-container
      hamurAlertDialogRoot
      #dialog="hamurAlertDialogRoot"
      [handle]="demoAlertDialog"
      [open]="open()"
      [triggerId]="triggerId()"
      (openChange)="handleOpenChange($event)"
    >
      <ng-template hamurAlertDialogPortal>
        <div hamurAlertDialogBackdrop class="backdrop"></div>
        <div hamurAlertDialogPopup class="dialog">
          <div class="dialog-intro">
            <h2 hamurAlertDialogTitle class="dialog-title">
              {{ messageOf(dialog.payload()) ?? 'Are you sure?' }}
            </h2>
            <p hamurAlertDialogDescription class="muted">This action cannot be undone.</p>
          </div>
          <div class="actions">
            <button hamurAlertDialogClose class="button">Cancel</button>
            <button hamurAlertDialogClose class="button danger">Confirm</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly demoAlertDialog = demoAlertDialog
  readonly open = signal(false)
  readonly triggerId = signal<string | null>(null)

  messageOf(payload: unknown) {
    return (payload as AlertPayload | undefined)?.message
  }

  handleOpenChange({ open, details }: AlertDialogOpenChangeEvent) {
    this.open.set(open)
    this.triggerId.set(details.trigger?.id ?? null)
  }

  openProgrammatically() {
    this.triggerId.set('alert-trigger-2')
    this.open.set(true)
  }
}
