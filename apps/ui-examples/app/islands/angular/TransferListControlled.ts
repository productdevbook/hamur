import { Component, signal } from '@angular/core'
import { TransferList } from '@hamur/ui-angular/transfer-list'
import type {
  TransferListRootActions,
  TransferListValueChangeEvent,
} from '@hamur/ui-angular/transfer-list'

interface Reviewer {
  id: string
  name: string
  away?: boolean
}

@Component({
  selector: 'transfer-list-controlled-example',
  imports: [TransferList],
  template: `
    <div class="stack">
      <div
        hamurTransferListRoot
        class="transfer-list"
        aria-label="Reviewers"
        [items]="reviewers"
        [value]="value()"
        [itemToStringLabel]="nameOf"
        [isItemEqualToValue]="sameReviewer"
        [isItemDisabled]="isAway"
        [actionsRef]="actionsRef"
        (valueChange)="onValueChange($event)"
      >
        <div hamurTransferListSource class="transfer-list-side">
          <div hamurTransferListLabel class="transfer-list-label">Team</div>
          <div hamurTransferListList #source="hamurTransferListList" class="transfer-list-list">
            @for (reviewer of source.shown(); track reviewer.id) {
              <div hamurTransferListItem class="transfer-list-item" [value]="reviewer">
                <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                <div hamurTransferListItemText class="transfer-list-item-text">
                  {{ reviewer.away ? reviewer.name + ' (away)' : reviewer.name }}
                </div>
              </div>
            }
          </div>
          <div hamurTransferListEmpty class="transfer-list-empty">Everyone is reviewing</div>
        </div>
        <div class="transfer-list-actions">
          <button hamurTransferListAction class="button" action="moveToTarget">Add</button>
          <button hamurTransferListAction class="button" action="moveToSource">Remove</button>
        </div>
        <div hamurTransferListTarget class="transfer-list-side">
          <div hamurTransferListLabel class="transfer-list-label">Reviewers</div>
          <div hamurTransferListList #target="hamurTransferListList" class="transfer-list-list">
            @for (reviewer of target.shown(); track reviewer.id) {
              <div hamurTransferListItem class="transfer-list-item" [value]="reviewer">
                <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                <div hamurTransferListItemText class="transfer-list-item-text">
                  {{ reviewer.away ? reviewer.name + ' (away)' : reviewer.name }}
                </div>
              </div>
            }
          </div>
          <div hamurTransferListEmpty class="transfer-list-empty">No reviewer yet</div>
        </div>
      </div>
      <div class="row">
        <button
          type="button"
          class="button transfer-list-everyone"
          (click)="actionsRef.current?.move('moveAllToTarget')"
        >
          Add everyone
        </button>
        <button type="button" class="button transfer-list-clear" (click)="value.set([])">
          Clear
        </button>
      </div>
      <p class="muted transfer-list-value">Reviewers: {{ names() }}</p>
      <p class="muted transfer-list-change">Last change: {{ change() }}</p>
    </div>
  `,
})
export default class Example {
  reviewers: Reviewer[] = [
    { id: 'ada', name: 'Ada Lovelace' },
    { id: 'grace', name: 'Grace Hopper' },
    { id: 'alan', name: 'Alan Turing', away: true },
    { id: 'katherine', name: 'Katherine Johnson' },
    { id: 'edsger', name: 'Edsger Dijkstra' },
  ]
  value = signal<Reviewer[]>([this.reviewers[1]])
  change = signal('none yet')
  actionsRef: { current: TransferListRootActions | null } = { current: null }
  nameOf = (reviewer: Reviewer) => reviewer.name
  sameReviewer = (item: Reviewer, value: Reviewer) => item.id === value.id
  isAway = (reviewer: Reviewer) => reviewer.away === true

  names() {
    return this.value().map(this.nameOf).join(', ') || 'none'
  }

  onValueChange(event: TransferListValueChangeEvent) {
    this.value.set(event.value)
    this.change.set(`${event.details.action} by ${event.details.reason}`)
  }
}
