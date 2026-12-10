import { For } from 'solid-js'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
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
} from '../../solid/transfer-list.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function renderItem(item: string) {
  return (
    <TransferListItem value={item}>
      <TransferListItemText>{item}</TransferListItemText>
      <TransferListItemIndicator keepMounted />
    </TransferListItem>
  )
}

function Example() {
  return (
    <TransferList class="mt-7" aria-label={label} items={items} defaultValue={defaultValue}>
      <TransferListSource>
        <TransferListLabel>{sourceLabel}</TransferListLabel>
        <TransferListList defaultSelection={defaultSelection}>{renderItem}</TransferListList>
      </TransferListSource>
      <TransferListActions>
        <For each={actions}>{(action) => <TransferListAction action={action} />}</For>
      </TransferListActions>
      <TransferListTarget>
        <TransferListLabel>{targetLabel}</TransferListLabel>
        <TransferListList>{renderItem}</TransferListList>
      </TransferListTarget>
    </TransferList>
  )
}

describe('TransferList', () => {
  it('renders the two Lists, the kept boxes and the role-less Actions with their chevrons', async () => {
    await render(() => <Example />)
    await expectTransferList(classNames)
  })

  it('moves the selection to Chosen on a press of its Action', async () => {
    await render(() => <Example />)
    await expectPressMoves(interact)
  })
})
