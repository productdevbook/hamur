import { Component, signal } from '@angular/core'
import { AlertDialog } from '@hamur/ui-angular/alert-dialog'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'alert-dialog-open-from-menu-example',
  imports: [AlertDialog, Menu],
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
            <!-- Open the alert dialog when the menu item is clicked -->
            <div hamurMenuItem class="menu-item" (click)="dialogOpen.set(true)">Delete…</div>
          </div>
        </div>
      </ng-template>
    </ng-container>

    <!-- Control the alert dialog state -->
    <ng-container
      hamurAlertDialogRoot
      [open]="dialogOpen()"
      (openChange)="dialogOpen.set($event.open)"
    >
      <ng-template hamurAlertDialogPortal>
        <div hamurAlertDialogBackdrop class="backdrop"></div>
        <div hamurAlertDialogPopup class="dialog">
          <div class="dialog-intro">
            <h2 hamurAlertDialogTitle class="dialog-title">Delete playlist?</h2>
            <p hamurAlertDialogDescription class="muted">You can't undo this action.</p>
          </div>
          <div class="actions">
            <button hamurAlertDialogClose class="button">Cancel</button>
            <button hamurAlertDialogClose class="button danger">Delete</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly dialogOpen = signal(false)
}
