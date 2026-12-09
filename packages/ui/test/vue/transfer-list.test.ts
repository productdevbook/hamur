import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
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
} from '../../vue/transfer-list'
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
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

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

const item = (value: string) =>
  h(TransferListItem, { key: value, value }, () => [
    h(TransferListItemText, null, () => value),
    h(TransferListItemIndicator, { keepMounted: true }),
  ])

const example = () =>
  h(TransferList, { class: 'mt-7', 'aria-label': label, items, defaultValue }, () => [
    h(TransferListSource, null, () => [
      h(TransferListLabel, null, () => sourceLabel),
      h(TransferListList, { defaultSelection }, { item }),
    ]),
    h(TransferListActions, null, () =>
      actions.map((action) => h(TransferListAction, { key: action, action })),
    ),
    h(TransferListTarget, null, () => [
      h(TransferListLabel, null, () => targetLabel),
      h(TransferListList, null, { item }),
    ]),
  ])

describe('TransferList', () => {
  it('renders the two Lists, the kept boxes and the role-less Actions with their chevrons', async () => {
    await render(example)
    await expectTransferList(classNames)
  })

  it('moves the selection to Chosen on a press of its Action', async () => {
    await render(example)
    await expectPressMoves()
  })
})
