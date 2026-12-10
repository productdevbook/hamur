import { Component } from '@angular/core'
import { TransferList } from '@hamur/ui-angular/transfer-list'

@Component({
  selector: 'transfer-list-example',
  imports: [TransferList],
  template: `
    <div class="stack">
      <h3 id="transfer-list-upgrades" class="transfer-list-heading">Upgrades</h3>
      <div
        hamurTransferListRoot
        class="transfer-list"
        aria-labelledby="transfer-list-upgrades"
        [items]="upgrades"
      >
        <div hamurTransferListSource class="transfer-list-side">
          <div hamurTransferListLabel class="transfer-list-label">Available</div>
          <div hamurTransferListList #source="hamurTransferListList" class="transfer-list-list">
            @for (item of source.shown(); track item) {
              <div hamurTransferListItem class="transfer-list-item" [value]="item">
                <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                <div hamurTransferListItemText class="transfer-list-item-text">{{ item }}</div>
              </div>
            }
          </div>
          <div hamurTransferListEmpty class="transfer-list-empty">Every upgrade is chosen</div>
        </div>
        <div class="transfer-list-actions">
          <button hamurTransferListAction class="button" action="moveToTarget">Add</button>
          <button hamurTransferListAction class="button button-square" action="moveAllToTarget">
            <svg
              class="transfer-list-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
            </svg>
          </button>
          <button hamurTransferListAction class="button" action="moveToSource">Remove</button>
          <button
            hamurTransferListAction
            class="button button-square transfer-list-back"
            action="moveAllToSource"
          >
            <svg
              class="transfer-list-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
            </svg>
          </button>
        </div>
        <div hamurTransferListTarget class="transfer-list-side">
          <div hamurTransferListLabel class="transfer-list-label">Chosen</div>
          <div hamurTransferListList #target="hamurTransferListList" class="transfer-list-list">
            @for (item of target.shown(); track item) {
              <div hamurTransferListItem class="transfer-list-item" [value]="item">
                <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                <div hamurTransferListItemText class="transfer-list-item-text">{{ item }}</div>
              </div>
            }
          </div>
          <div hamurTransferListEmpty class="transfer-list-empty">No upgrades chosen</div>
        </div>
      </div>
      <p class="muted">
        Enter moves the selected upgrades, or the focused one, to the other list; Delete moves them
        back.
      </p>
    </div>
  `,
})
export default class Example {
  upgrades = [
    'Leather seats',
    'Front seat warmers',
    'Rear bike rack',
    'Rear seat warmers',
    'Sunroof',
    'Tow hitch',
  ]
}
