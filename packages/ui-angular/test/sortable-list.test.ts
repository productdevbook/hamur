import { Component, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { SortableList, SortableListRoot } from '../src/sortable-list'
import { fireEvent, flush, render, screen } from './helpers'

const ITEMS = `
  <ol hamurSortableListList #list="hamurSortableListList" aria-label="Fruits" data-testid="list">
    @for (fruit of list.items(); track fruit) {
      <li hamurSortableListItem [value]="fruit" [attr.data-testid]="'item-' + fruit">
        <button hamurSortableListHandle [attr.data-testid]="'handle-' + fruit">
          <svg aria-hidden="true" width="10" height="10"></svg>
        </button>
        <span>{{ fruit }}</span>
        <button hamurSortableListMoveButton to="previous" [attr.data-testid]="'up-' + fruit">^</button>
        <button hamurSortableListMoveButton to="next" [attr.data-testid]="'down-' + fruit">v</button>
      </li>
    }
  </ol>`

const order = () =>
  Array.from(screen.getByTestId('list').children).map(
    (item) => item.querySelector('span')!.textContent,
  )
const hidden = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLInputElement>(':scope > input[type="hidden"]')).map(
    (input) => input.value,
  )

describe('SortableList smoke', () => {
  it('moves an item with a MoveButton, emits valueChange and submits the new order', async () => {
    const changes: { value: readonly string[]; details: unknown }[] = []
    @Component({
      imports: [SortableList],
      template: `<div
        hamurSortableListRoot
        name="fruits"
        [defaultValue]="fruits"
        (valueChange)="changes.push($event)"
        data-testid="root"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {
      fruits = ['Apples', 'Bananas', 'Cherries']
      changes = changes
    }
    await render(Host)
    expect(order()).toEqual(['Apples', 'Bananas', 'Cherries'])
    expect(screen.getByTestId('handle-Apples')).toHaveAttribute('aria-label', 'Reorder Apples')
    expect(screen.getByTestId('up-Apples')).toHaveAttribute('aria-disabled', 'true')

    screen.getByTestId('down-Apples').click()
    await flush()

    expect(order()).toEqual(['Bananas', 'Apples', 'Cherries'])
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toEqual(['Bananas', 'Apples', 'Cherries'])
    expect(changes[0].details).toMatchObject({ item: 'Apples', from: 0, to: 1 })
    expect(hidden(screen.getByTestId('root'))).toEqual(['Bananas', 'Apples', 'Cherries'])
  })

  it('picks an item up and moves it with the keys', async () => {
    @Component({
      imports: [SortableList],
      template: `<div hamurSortableListRoot [defaultValue]="fruits" data-testid="root">
        ${ITEMS}
      </div>`,
    })
    class Host {
      fruits = ['Apples', 'Bananas', 'Cherries']
    }
    await render(Host)
    const handle = screen.getByTestId('handle-Apples')
    handle.focus()
    fireEvent.keyDown(handle, { key: ' ' })
    await flush()
    expect(handle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('item-Apples')).toHaveAttribute('data-grabbed')
    fireEvent.keyDown(handle, { key: 'ArrowDown' })
    fireEvent.keyDown(handle, { key: ' ' })
    await flush()
    expect(order()).toEqual(['Bananas', 'Apples', 'Cherries'])
    expect(handle).toHaveAttribute('aria-pressed', 'false')
  })

  it('keeps a controlled value when the change is not applied', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [SortableList],
      template: `<div hamurSortableListRoot [value]="fruits" (valueChange)="onChange($event)">
        ${ITEMS}
      </div>`,
    })
    class Host {
      fruits = ['Apples', 'Bananas']
      onChange = onChange
    }
    await render(Host)
    screen.getByTestId('down-Apples').click()
    await flush()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(order()).toEqual(['Apples', 'Bananas'])
  })

  it('moves an item through the exported actions', async () => {
    @Component({
      imports: [SortableList],
      template: `<div hamurSortableListRoot #root="hamurSortableListRoot" [defaultValue]="fruits">
        ${ITEMS}
      </div>`,
    })
    class Host {
      fruits = ['Apples', 'Bananas', 'Cherries']
      root = viewChild.required<SortableListRoot>('root')
    }
    const { component } = await render(Host)
    const root = component.root()
    expect(root.actions.move('Cherries', 0)).toBe(true)
    await flush()
    expect(order()).toEqual(['Cherries', 'Apples', 'Bananas'])
  })

  it('lets an aria-label written on the Handle name it', async () => {
    @Component({
      imports: [SortableList],
      template: `<div hamurSortableListRoot [defaultValue]="fruits">
        <ol hamurSortableListList #list="hamurSortableListList" aria-label="Fruits">
          @for (fruit of list.items(); track fruit) {
            <li hamurSortableListItem [value]="fruit">
              <button hamurSortableListHandle aria-label="Drag" data-testid="handle">
                <svg aria-hidden="true"></svg>
              </button>
            </li>
          }
        </ol>
      </div>`,
    })
    class Host {
      fruits = ['Apples']
    }
    await render(Host)
    expect(screen.getByTestId('handle')).toHaveAttribute('aria-label', 'Drag')
  })
})
