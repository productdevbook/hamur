import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
} from '../../vue/sortable-list'
import { expectPressMoves, expectSortableList, items, label } from '../sortable-list-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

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

const item = (value: string) =>
  h(SortableListItem, { key: value, value }, () => [
    h(SortableListHandle),
    h('span', null, value),
    h(SortableListMoveButton, { to: 'previous' }),
    h(SortableListMoveButton, { to: 'next' }),
  ])

const example = () =>
  h(SortableList, { class: 'mt-7', defaultValue: items }, () =>
    h(SortableListList, { 'aria-label': label }, { item }),
  )

describe('SortableList', () => {
  it('renders its classes, the named Handle and MoveButtons and their icons', async () => {
    await render(example)
    await expectSortableList(classNames)
  })

  it('moves an Item down on a press of its MoveButton', async () => {
    await render(example)
    await expectPressMoves()
  })
})
