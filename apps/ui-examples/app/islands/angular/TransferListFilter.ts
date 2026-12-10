import { Component } from '@angular/core'
import { TransferList } from '@hamur/ui-angular/transfer-list'

@Component({
  selector: 'transfer-list-filter-example',
  imports: [TransferList],
  template: `
    <div
      hamurTransferListRoot
      class="transfer-list"
      aria-label="Office cities"
      [items]="cities"
      [defaultValue]="chosen"
    >
      <div hamurTransferListSource class="transfer-list-side">
        <div hamurTransferListLabel class="transfer-list-label">Available</div>
        <input
          hamurTransferListFilter
          class="input transfer-list-filter"
          aria-label="Filter available"
          placeholder="Filter"
        />
        <div hamurTransferListList #source="hamurTransferListList" class="transfer-list-list">
          @for (city of source.shown(); track city) {
            <div hamurTransferListItem class="transfer-list-item" [value]="city">
              <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
              <div hamurTransferListItemText class="transfer-list-item-text">{{ city }}</div>
            </div>
          }
        </div>
        <div hamurTransferListEmpty class="transfer-list-empty">No city to show</div>
      </div>
      <div class="transfer-list-actions">
        <button hamurTransferListAction class="button" action="moveToTarget">Add</button>
        <button hamurTransferListAction class="button" action="moveAllToTarget">Add shown</button>
        <button hamurTransferListAction class="button" action="moveToSource">Remove</button>
        <button hamurTransferListAction class="button" action="moveAllToSource">
          Remove shown
        </button>
      </div>
      <div hamurTransferListTarget class="transfer-list-side">
        <div hamurTransferListLabel class="transfer-list-label">Chosen</div>
        <input
          hamurTransferListFilter
          class="input transfer-list-filter"
          aria-label="Filter chosen"
          placeholder="Filter"
        />
        <div hamurTransferListList #target="hamurTransferListList" class="transfer-list-list">
          @for (city of target.shown(); track city) {
            <div hamurTransferListItem class="transfer-list-item" [value]="city">
              <span hamurTransferListItemIndicator class="transfer-list-item-indicator">✓</span>
              <div hamurTransferListItemText class="transfer-list-item-text">{{ city }}</div>
            </div>
          }
        </div>
        <div hamurTransferListEmpty class="transfer-list-empty">No city to show</div>
      </div>
    </div>
  `,
})
export default class Example {
  cities = [
    'Amsterdam',
    'Berlin',
    'Lisbon',
    'Madrid',
    'Oslo',
    'Paris',
    'Prague',
    'Rome',
    'Stockholm',
    'Vienna',
    'Warsaw',
    'Zurich',
  ]
  chosen = ['Lisbon']
}
