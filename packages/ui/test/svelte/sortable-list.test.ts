import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'
import { expectPressMoves, expectSortableList, items, label } from '../sortable-list-fixture.ts'
import SortableListFixture from './fixtures/SortableListFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.sortableListClassName, 'mt-7'),
  list: styles.sortableListListClassName,
  item: styles.sortableListItemClassName,
  handle: cn(
    buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
    styles.sortableListHandleClassName,
  ),
  moveButton: cn(
    buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
    styles.sortableListMoveButtonClassName,
  ),
  icon: styles.sortableListIconClassName,
  vertical: styles.sortableListVerticalIconClassName,
  horizontal: styles.sortableListHorizontalIconClassName,
  moveHorizontal: styles.sortableListMoveHorizontalIconClassName,
}

const props = { label, defaultValue: items }

describe('SortableList', () => {
  it('renders its classes, the named Handle and MoveButtons and their icons', async () => {
    await mount(SortableListFixture, props)
    await expectSortableList(classNames)
  })

  it('moves an Item down on a press of its MoveButton', async () => {
    await mount(SortableListFixture, props)
    await expectPressMoves(interact)
  })
})
