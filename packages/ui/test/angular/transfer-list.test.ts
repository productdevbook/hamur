import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  TransferList,
  TransferListAction,
  TransferListActions,
  TransferListItem,
  TransferListItemIndicator,
  TransferListItemText,
  TransferListLabel,
  TransferListList,
  TransferListSource,
  TransferListTarget,
} from '../../angular/transfer-list/transfer-list.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'
import {
  actions,
  defaultSelection,
  defaultValue,
  expectPressMoves,
  expectTransferList,
  items,
  label,
  sourceLabel,
  targetLabel,
} from '../transfer-list-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.transferListClassName, 'mt-7'),
  source: styles.transferListSourceClassName,
  target: styles.transferListTargetClassName,
  label: styles.transferListLabelClassName,
  list: styles.transferListListClassName,
  item: styles.transferListItemClassName,
  itemText: styles.transferListItemTextClassName,
  itemIndicator: styles.transferListItemIndicatorClassName,
  check: styles.transferListItemIndicatorCheckClassName,
  actions: styles.transferListActionsClassName,
  action: cn(
    buttonVariants({ variant: 'outline', size: 'icon-sm' }),
    styles.transferListActionClassName,
  ),
  icon: styles.transferListActionIconClassName,
}

const item = `<div uiTransferListItem [value]="item"><div uiTransferListItemText>{{ item }}</div><span uiTransferListItemIndicator keepMounted></span></div>`

@Component({
  imports: [
    TransferList,
    TransferListAction,
    TransferListActions,
    TransferListItem,
    TransferListItemIndicator,
    TransferListItemText,
    TransferListLabel,
    TransferListList,
    TransferListSource,
    TransferListTarget,
  ],
  template: `
    <div
      uiTransferList
      [aria-label]="label"
      [items]="items"
      [defaultValue]="defaultValue"
      [class]="'mt-7'"
    >
      <div uiTransferListSource>
        <div uiTransferListLabel>{{ sourceLabel }}</div>
        <div uiTransferListList #source="uiTransferListList" [defaultSelection]="defaultSelection">
          @for (item of source.shown(); track item) {
            ${item}
          }
        </div>
      </div>
      <div uiTransferListActions>
        @for (action of actions; track action) {
          <button uiTransferListAction [action]="action"></button>
        }
      </div>
      <div uiTransferListTarget>
        <div uiTransferListLabel>{{ targetLabel }}</div>
        <div uiTransferListList #target="uiTransferListList">
          @for (item of target.shown(); track item) {
            ${item}
          }
        </div>
      </div>
    </div>
  `,
})
class Example {
  readonly label = label
  readonly sourceLabel = sourceLabel
  readonly targetLabel = targetLabel
  readonly items = items
  readonly defaultValue = defaultValue
  readonly defaultSelection = defaultSelection
  readonly actions = actions
}

async function press(action: () => void) {
  action()
  await flush()
}

describe('TransferList', () => {
  it('renders the two Lists, the kept boxes and the role-less Actions with their chevrons', async () => {
    await render(Example)
    await flush()
    await expectTransferList(classNames)
  })

  it('moves the selection to Chosen on a press of its Action', async () => {
    await render(Example)
    await flush()
    await expectPressMoves(press)
  })
})
