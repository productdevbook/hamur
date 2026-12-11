import { Component } from '@angular/core'
import { Popover, createPopoverHandle } from '@hamur/ui-angular/popover'

const demoPopover = createPopoverHandle<string>()

// An inline image keeps the example off the network; use your own URL in an app.
const avatar =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='%232457d6'/%3E%3Ccircle cx='24' cy='19' r='8' fill='white'/%3E%3Cpath d='M8 48a16 16 0 0 1 32 0' fill='white'/%3E%3C/svg%3E"

@Component({
  selector: 'popover-detached-triggers-full-example',
  imports: [Popover],
  template: `
    <div class="row">
      <button hamurPopoverTrigger class="button" [handle]="demoPopover" payload="notifications">
        Notifications
      </button>

      <button hamurPopoverTrigger class="button" [handle]="demoPopover" payload="activity">
        Activity
      </button>

      <button hamurPopoverTrigger class="button" [handle]="demoPopover" payload="profile">
        Profile
      </button>

      <ng-container hamurPopoverRoot [handle]="demoPopover" #popover="hamurPopoverRoot">
        <ng-template hamurPopoverPortal>
          <div hamurPopoverPositioner [sideOffset]="8" class="popup-morph-positioner">
            <div hamurPopoverPopup class="popover popup-morph">
              <div hamurPopoverArrow class="arrow"></div>

              <div hamurPopoverViewport class="popup-morph-viewport">
                @switch (popover.payload()) {
                  @case ('notifications') {
                    <div class="popover-panel">
                      <h2 hamurPopoverTitle class="popover-title">Notifications</h2>
                      <p hamurPopoverDescription class="muted">You are all caught up. Good job!</p>
                    </div>
                  }
                  @case ('activity') {
                    <div class="popover-panel">
                      <h2 hamurPopoverTitle class="popover-title">Activity</h2>
                      <p hamurPopoverDescription class="muted">
                        Nothing interesting happened recently.
                      </p>
                    </div>
                  }
                  @case ('profile') {
                    <div class="popover-profile">
                      <h2 hamurPopoverTitle class="popover-title">Jason Eventon</h2>
                      <img
                        [src]="avatar"
                        width="48"
                        height="48"
                        alt=""
                        class="popover-profile-avatar"
                      />
                      <span class="muted">Pro plan</span>
                      <div class="popover-profile-actions">
                        <a href="#top">Profile settings</a>
                        <a href="#top">Log out</a>
                      </div>
                    </div>
                  }
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  demoPopover = demoPopover
  avatar = avatar
}
