import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/transfer-list.ts'
import { buttonVariants } from '../../styles/button.ts'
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
import TransferListFixture from './fixtures/TransferListFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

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

const props = {
  label,
  sourceLabel,
  targetLabel,
  items,
  defaultValue,
  defaultSelection,
  actions,
}

describe('TransferList', () => {
  it('renders the two Lists, the kept boxes and the role-less Actions with their chevrons', async () => {
    await mount(TransferListFixture, props)
    await expectTransferList(classNames)
  })

  it('moves the selection to Chosen on a press of its Action', async () => {
    await mount(TransferListFixture, props)
    await expectPressMoves(interact)
  })
})
