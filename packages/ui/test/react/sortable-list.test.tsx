import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../react/button.tsx'
import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
} from '../../react/sortable-list.tsx'
import * as styles from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'
import { expectPressMoves, expectSortableList, items, label } from '../sortable-list-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function renderItem(item: string) {
  return (
    <SortableListItem key={item} value={item}>
      <SortableListHandle />
      <span>{item}</span>
      <SortableListMoveButton to="previous" />
      <SortableListMoveButton to="next" />
    </SortableListItem>
  )
}

function Example() {
  return (
    <SortableList className="mt-7" defaultValue={items}>
      <SortableListList aria-label={label}>{renderItem}</SortableListList>
    </SortableList>
  )
}

describe('SortableList', () => {
  it('renders its classes, the named Handle and MoveButtons and their icons', async () => {
    await render(<Example />)
    await expectSortableList(classNames)
  })

  it('moves an Item down on a press of its MoveButton', async () => {
    await render(<Example />)
    await expectPressMoves(interact)
  })
})
