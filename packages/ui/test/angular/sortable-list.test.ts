import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
} from '../../angular/sortable-list/sortable-list.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'
import { expectPressMoves, expectSortableList, items, label } from '../sortable-list-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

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

@Component({
  imports: [
    SortableList,
    SortableListHandle,
    SortableListItem,
    SortableListList,
    SortableListMoveButton,
  ],
  template: `
    <div uiSortableList [defaultValue]="items" [class]="'mt-7'">
      <ol uiSortableListList #list="uiSortableListList" [attr.aria-label]="label">
        @for (item of list.items(); track item) {
          <li uiSortableListItem [value]="item">
            <button uiSortableListHandle></button>
            <span>{{ item }}</span>
            <button uiSortableListMoveButton to="previous"></button>
            <button uiSortableListMoveButton to="next"></button>
          </li>
        }
      </ol>
    </div>
  `,
})
class Example {
  readonly label = label
  readonly items = items
}

async function press(action: () => void) {
  action()
  await flush()
}

describe('SortableList', () => {
  it('renders its classes, the named Handle and MoveButtons and their icons', async () => {
    await render(Example)
    await flush()
    await expectSortableList(classNames)
  })

  it('moves an Item down on a press of its MoveButton', async () => {
    await render(Example)
    await flush()
    await expectPressMoves(press)
  })
})
