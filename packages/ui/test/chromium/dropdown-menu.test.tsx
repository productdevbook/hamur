import { afterEach, expect, it } from 'vitest'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuFilterProvider,
  DropdownMenuInput,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuList,
  DropdownMenuTrigger,
} from '../../react/dropdown-menu.tsx'
import { slot } from '../react/parts.tsx'
import { cleanup, interact, render } from '../react/render.tsx'

afterEach(cleanup)

it('shows which action Enter will activate while focus stays in the filter', async () => {
  await render(
    <DropdownMenuFilterProvider>
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuInput aria-label="Filter actions" />
          <DropdownMenuList>
            <DropdownMenuLinkItem href="#settings">Settings</DropdownMenuLinkItem>
            <DropdownMenuItem>Rename</DropdownMenuItem>
          </DropdownMenuList>
        </DropdownMenuContent>
      </DropdownMenu>
    </DropdownMenuFilterProvider>,
  )
  const input = slot('dropdown-menu-input')!
  await interact(() => input.focus())
  await interact(() => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  })
  const link = slot('dropdown-menu-link-item')!
  const action = slot('dropdown-menu-item')!
  expect(document.activeElement).toBe(input)
  expect(input.getAttribute('aria-activedescendant')).toBe(link.id)
  expect(getComputedStyle(link).backgroundColor).not.toBe(getComputedStyle(action).backgroundColor)
})
