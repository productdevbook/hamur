import { Component } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'

@Component({
  selector: 'dialog-uncontained-example',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot>
      <button hamurDialogTrigger class="button">Open dialog</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogViewport class="uncontained-viewport">
          <div hamurDialogPopup class="uncontained-root">
            <button hamurDialogClose class="uncontained-close" aria-label="Close">
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-linecap="square"
                stroke-linejoin="round"
                class="icon"
              >
                <path d="m2.5 2.5 11 11m-11 0 11-11" />
              </svg>
            </button>
            <div class="uncontained-popup"></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
