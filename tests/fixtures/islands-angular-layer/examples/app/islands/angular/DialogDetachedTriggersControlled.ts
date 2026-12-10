import { Component, signal } from "@angular/core"
import { Dialog, createDialogHandle, type DialogOpenChangeEvent } from "@hamur/ui-angular/dialog"

const demoDialog = createDialogHandle<number>()

@Component({
  selector: "dialog-detached-triggers-controlled-example",
  imports: [Dialog],
  template: `
    <div class="button-row">
      <button hamurDialogTrigger class="button" [handle]="demoDialog" id="trigger-1" [payload]="1">
        Open 1
      </button>
      <button hamurDialogTrigger class="button" [handle]="demoDialog" id="trigger-2" [payload]="2">
        Open 2
      </button>
      <button hamurDialogTrigger class="button" [handle]="demoDialog" id="trigger-3" [payload]="3">
        Open 3
      </button>
      <button class="button" type="button" (click)="openProgrammatically()">
        Open programmatically
      </button>
    </div>

    <ng-container
      hamurDialogRoot
      #dialog="hamurDialogRoot"
      [handle]="demoDialog"
      [open]="open()"
      [triggerId]="triggerId()"
      (openChange)="handleOpenChange($event)"
    >
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog">
          @if (dialog.payload() !== undefined) {
            <h2 hamurDialogTitle class="dialog-title">Dialog {{ dialog.payload() }}</h2>
          }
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
  readonly open = signal(false)
  readonly triggerId = signal<string | null>(null)

  handleOpenChange({ open, details }: DialogOpenChangeEvent) {
    this.open.set(open)
    this.triggerId.set(details.trigger?.id ?? null)
  }

  openProgrammatically() {
    this.triggerId.set("trigger-2")
    this.open.set(true)
  }
}
