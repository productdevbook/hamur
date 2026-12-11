import { Component, input, output } from '@angular/core'
import { Dialog, type DialogOpenChangeEvent } from '@hamur/ui-angular/dialog'

// Controlled: the compare page owns `open` and hears every change with its reason.
@Component({
  selector: 'compare-dialog',
  imports: [Dialog],
  template: `
    <ng-container
      hamurDialogRoot
      [open]="open()"
      [modal]="false"
      disablePointerDismissal
      (openChange)="openChange.emit($event)"
    >
      <button hamurDialogTrigger class="button">Open dialog</button>
      <ng-template hamurDialogPortal [container]="container()" keepMounted>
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
export default class Example {
  readonly open = input.required<boolean>()
  readonly container = input.required<HTMLElement>()
  readonly openChange = output<DialogOpenChangeEvent>()
}
