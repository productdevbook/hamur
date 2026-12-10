import { Component } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'
import { play } from './_play'

@Component({
  selector: 'dialog-example',
  imports: [Dialog],
  template: `
    <ng-container
      hamurDialogRoot
      [open]="play.value('Root', 'open')"
      [modal]="play.value('Root', 'modal') ?? true"
      (openChange)="play.emit('Root', 'openChange', $event)"
    >
      <button hamurDialogTrigger class="button">Open dialog</button>
      <ng-template hamurDialogPortal [container]="play.value('Portal', 'container')">
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog" [attr.data-cmp-popup]="play.value('Popup', 'data-cmp-popup')">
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
  protected readonly play = play
}
