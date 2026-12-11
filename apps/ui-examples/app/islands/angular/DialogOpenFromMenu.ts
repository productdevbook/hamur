import { Component, signal } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'dialog-open-from-menu-example',
  imports: [Dialog, Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger class="button">
        Playlist
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="icon">
          <path d="M12 6H4l4 4.5z" />
        </svg>
      </button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="8" align="start">
          <div hamurMenuPopup class="menu">
            <div hamurMenuItem class="menu-item">Play</div>
            <div hamurMenuItem class="menu-item">Share</div>
            <div hamurMenuSeparator class="menu-separator"></div>
            <!-- Open the dialog when the menu item is clicked -->
            <div hamurMenuItem class="menu-item" (click)="dialogOpen.set(true)">Details…</div>
          </div>
        </div>
      </ng-template>
    </ng-container>

    <!-- Control the dialog state -->
    <ng-container hamurDialogRoot [open]="dialogOpen()" (openChange)="dialogOpen.set($event.open)">
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog">
          <div class="dialog-intro">
            <h2 hamurDialogTitle class="dialog-title">Playlist details</h2>
            <p hamurDialogDescription class="muted">
              This playlist contains 24 songs and was last updated today.
            </p>
          </div>
          <div class="actions">
            <button hamurDialogClose class="button">Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly dialogOpen = signal(false)
}
