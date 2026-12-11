import { Component } from '@angular/core'
import {
  TransferList,
  TransferListAction,
  TransferListActions,
  TransferListEmpty,
  TransferListItem,
  TransferListItemIndicator,
  TransferListItemText,
  TransferListLabel,
  TransferListList,
  TransferListSource,
  TransferListTarget,
} from '@hamur/ui/angular/transfer-list/transfer-list'

@Component({
  selector: 'ui-transfer-list-demo',
  imports: [
    TransferList,
    TransferListAction,
    TransferListActions,
    TransferListEmpty,
    TransferListItem,
    TransferListItemIndicator,
    TransferListItemText,
    TransferListLabel,
    TransferListList,
    TransferListSource,
    TransferListTarget,
  ],
  template: `
    <div uiTransferList aria-label="Upgrades" [items]="upgrades" [defaultValue]="chosen">
      <div uiTransferListSource>
        <div uiTransferListLabel>Available</div>
        <div uiTransferListList #source="uiTransferListList" [defaultSelection]="selected">
          @for (item of source.shown(); track item) {
            <div uiTransferListItem [value]="item">
              <div uiTransferListItemText>{{ item }}</div>
              <span uiTransferListItemIndicator keepMounted></span>
            </div>
          }
        </div>
        <div uiTransferListEmpty>No upgrades available</div>
      </div>
      <div uiTransferListActions>
        @for (action of actions; track action) {
          <button uiTransferListAction [action]="action"></button>
        }
      </div>
      <div uiTransferListTarget>
        <div uiTransferListLabel>Chosen</div>
        <div uiTransferListList #target="uiTransferListList">
          @for (item of target.shown(); track item) {
            <div uiTransferListItem [value]="item">
              <div uiTransferListItemText>{{ item }}</div>
              <span uiTransferListItemIndicator keepMounted></span>
            </div>
          }
        </div>
        <div uiTransferListEmpty>No upgrades chosen</div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly upgrades = ['Leather seats', 'Front seat warmers', 'Rear bike rack', 'Sunroof']
  readonly chosen = ['Rear bike rack']
  readonly selected = ['Sunroof']
  readonly actions = ['moveAllToTarget', 'moveToTarget', 'moveToSource', 'moveAllToSource'] as const
}
