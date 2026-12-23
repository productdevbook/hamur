import { Component, signal } from '@angular/core'
import { SwipeActions } from '@hamur/ui-angular/swipe-actions'
import type { SwipeActionsOpenSide, SwipeActionsOpenSideChangeReason } from '@hamur/ui-core'

@Component({
  selector: 'swipe-actions-controlled-example',
  imports: [SwipeActions],
  template: `
    <div class="stack">
      <div class="swipe-actions-list">
        <div hamurSwipeActionsRoot class="swipe-actions"
          [openSide]="openSide()"
          (openSideChange)="change($event.openSide, $event.details.reason)">
          <div hamurSwipeActionsActions side="start" class="swipe-actions-actions">
            <button hamurSwipeActionsAction class="swipe-actions-action">Pin</button>
          </div>
          <div hamurSwipeActionsContent class="swipe-actions-content">
            <span class="swipe-actions-body">
              <span class="swipe-actions-name">Weekly summary</span>
              <span class="swipe-actions-detail">The app holds which side is open</span>
            </span>
            <button hamurSwipeActionsTrigger class="swipe-actions-trigger" aria-label="Actions for Weekly summary">
              More
            </button>
          </div>
          <div hamurSwipeActionsActions class="swipe-actions-actions">
            <button hamurSwipeActionsAction class="swipe-actions-action">Archive</button>
          </div>
        </div>
      </div>
      <div class="swipe-actions-bar">
        <button type="button" class="swipe-actions-button" (click)="openSide.set('start')">
          Show start
        </button>
        <button type="button" class="swipe-actions-button" (click)="openSide.set('end')">
          Show end
        </button>
      </div>
      <p class="muted">Open side: {{ openSide() ?? 'none' }}. Last reason: {{ reason() }}.</p>
    </div>
  `,
})
export default class Example {
  openSide = signal<SwipeActionsOpenSide>(null)
  reason = signal('none')

  change(side: SwipeActionsOpenSide, reason: SwipeActionsOpenSideChangeReason) {
    this.openSide.set(side)
    this.reason.set(reason)
  }
}
