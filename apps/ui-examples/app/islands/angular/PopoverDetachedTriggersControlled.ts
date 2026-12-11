import { Component, signal } from '@angular/core'
import { Popover, createPopoverHandle, type PopoverOpenChangeEvent } from '@hamur/ui-angular/popover'

const demoPopover = createPopoverHandle()

@Component({
  selector: 'popover-detached-triggers-controlled-example',
  imports: [Popover],
  template: `
    <div class="row">
      <button hamurPopoverTrigger class="button" [handle]="demoPopover" id="trigger-1">
        Trigger 1
      </button>

      <button hamurPopoverTrigger class="button" [handle]="demoPopover" id="trigger-2">
        Trigger 2
      </button>

      <button hamurPopoverTrigger class="button" [handle]="demoPopover" id="trigger-3">
        Trigger 3
      </button>

      <button type="button" class="button" (click)="openProgrammatically()">
        Open programmatically
      </button>
    </div>

    <ng-container
      hamurPopoverRoot
      [handle]="demoPopover"
      [open]="open()"
      [triggerId]="triggerId()"
      (openChange)="handleOpenChange($event)"
    >
      <ng-template hamurPopoverPortal>
        <div hamurPopoverPositioner [sideOffset]="8">
          <div hamurPopoverPopup class="popover">
            <div hamurPopoverArrow class="arrow"></div>
            <h2 hamurPopoverTitle class="popover-title">Notifications</h2>
            <p hamurPopoverDescription class="muted">You are all caught up. Good job!</p>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  demoPopover = demoPopover
  open = signal(false)
  triggerId = signal<string | null>(null)

  handleOpenChange({ open, details }: PopoverOpenChangeEvent) {
    this.open.set(open)
    this.triggerId.set(details.trigger?.id ?? null)
  }

  openProgrammatically() {
    this.triggerId.set('trigger-2')
    this.open.set(true)
  }
}
