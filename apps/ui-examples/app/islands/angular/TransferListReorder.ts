import { Component } from '@angular/core'
import { TransferList } from '@hamur/ui-angular/transfer-list'

@Component({
  selector: 'transfer-list-reorder-example',
  imports: [TransferList],
  template: `
    <div class="stack">
      <div
        hamurTransferListRoot
        class="transfer-list"
        aria-label="Table columns"
        [items]="columns"
        [defaultValue]="shown"
        reorderable
        allowDrag
      >
        <div hamurTransferListSource class="transfer-list-side">
          <div hamurTransferListLabel class="transfer-list-label">Hidden</div>
          <div hamurTransferListList #source="hamurTransferListList" class="transfer-list-list">
            @for (column of source.shown(); track column) {
              <div hamurTransferListItem class="transfer-list-item" [value]="column">
                <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                <div hamurTransferListItemText class="transfer-list-item-text">{{ column }}</div>
              </div>
            }
          </div>
          <div hamurTransferListEmpty class="transfer-list-empty">Every column is shown</div>
        </div>
        <div class="transfer-list-actions">
          <button hamurTransferListAction class="button" action="moveToTarget">Show</button>
          <button hamurTransferListAction class="button" action="moveToSource">Hide</button>
        </div>
        <div hamurTransferListTarget class="transfer-list-side">
          <div hamurTransferListLabel class="transfer-list-label">Shown</div>
          <div hamurTransferListList #target="hamurTransferListList" class="transfer-list-list">
            @for (column of target.shown(); track column) {
              <div hamurTransferListItem class="transfer-list-item" [value]="column">
                <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
                <div hamurTransferListItemText class="transfer-list-item-text">{{ column }}</div>
              </div>
            }
          </div>
          <div hamurTransferListEmpty class="transfer-list-empty">No column is shown</div>
        </div>
        <div class="transfer-list-order">
          <button hamurTransferListAction class="button button-square" action="moveUp">
            <svg
              class="transfer-list-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </button>
          <button
            hamurTransferListAction
            class="button button-square transfer-list-down"
            action="moveDown"
          >
            <svg
              class="transfer-list-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </button>
        </div>
      </div>
      <p class="muted">
        Alt+↑ and Alt+↓ move the selected columns; drag a column to the other list or to a place in
        Shown.
      </p>
    </div>
  `,
})
export default class Example {
  columns = ['Name', 'Email', 'Role', 'Team', 'Location', 'Last seen']
  shown = ['Name', 'Email', 'Role']
}
