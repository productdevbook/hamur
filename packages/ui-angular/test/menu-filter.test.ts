import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Menu } from '../src/menu'
import type { MenuFilterValueChangeEvent } from '../src/menu'
import { render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurMenuFilterProvider (valueChange)="onValueChange($event)">
    <ng-container hamurMenuRoot [defaultOpen]="true">
      <button hamurMenuTrigger>Actions</button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner>
          <div hamurMenuPopup data-testid="popup">
            <input hamurMenuInput aria-label="Filter actions" />
            <button hamurMenuClear data-testid="clear">Clear</button>
            <div hamurMenuEmpty data-testid="empty">No actions</div>
            <div hamurMenuList>
              <div hamurMenuItem>Rename</div>
              <div hamurMenuSeparator></div>
              <div hamurMenuGroup data-testid="group">
                <div hamurMenuCheckboxItem data-testid="pin">Pin</div>
              </div>
              <div hamurMenuItem>Delete</div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  </ng-container>
`

function create() {
  const onValueChange = vi.fn()
  @Component({ imports: [Menu], template: TEMPLATE })
  class Host {
    onValueChange = (event: MenuFilterValueChangeEvent) =>
      onValueChange(event.value, event.details.reason)
  }
  return { Host, onValueChange }
}

describe('Menu filter smoke', () => {
  it('filters the items as the input changes and shows the empty state', async () => {
    const { Host, onValueChange } = create()
    const { user } = await render(Host)
    const input = await screen.findByRole('searchbox', { name: 'Filter actions' })
    await waitFor(() => expect(input).toHaveFocus())
    expect(screen.getByTestId('popup')).toHaveAttribute('role', 'dialog')
    expect(screen.getByRole('menu')).toHaveAttribute('aria-labelledby')
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'horizontal')
    expect(screen.queryByTestId('clear')).toBe(null)
    expect(screen.queryByTestId('empty')).toBe(null)

    await user.type(input, 'del')
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null))
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible()
    // A group whose items are all filtered out hides.
    expect(screen.getByTestId('group')).toHaveAttribute('hidden')
    expect(screen.getByTestId('clear')).toBeVisible()
    expect(onValueChange).toHaveBeenLastCalledWith('del', 'input-change')

    await user.type(input, 'zzz')
    await waitFor(() => expect(screen.getByTestId('empty')).toBeVisible())
    expect(screen.queryByRole('menuitem')).toBe(null)
  })

  it('keeps virtual focus on the input and keeps the state of a filtered-out item', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    const input = await screen.findByRole('searchbox', { name: 'Filter actions' })
    await waitFor(() => expect(input).toHaveFocus())

    await user.keyboard('[ArrowDown]')
    const rename = screen.getByRole('menuitem', { name: 'Rename' })
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('aria-activedescendant', rename.id)

    await user.click(screen.getByTestId('pin'))
    expect(screen.getByTestId('pin')).toHaveAttribute('aria-checked', 'true')
    await user.type(input, 'ren')
    await waitFor(() => expect(screen.queryByTestId('pin')).toBe(null))
    await user.click(screen.getByTestId('clear'))
    await waitFor(() => expect(input).toHaveValue(''))
    expect(screen.getByTestId('pin')).toHaveAttribute('aria-checked', 'true')
  })
})
