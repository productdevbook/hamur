import { afterEach, describe, expect, it } from 'vitest'
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from '../../react/menubar.tsx'
import * as menu from '../../styles/dropdown-menu.ts'
import * as styles from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <Menubar className="mt-7">
      <MenubarMenu>
        <MenubarTrigger className="mt-7">File</MenubarTrigger>
        <MenubarContent className="mt-7">
          <MenubarGroup>
            <MenubarLabel className="mt-7">Recent</MenubarLabel>
            <MenubarItem className="mt-7">
              New Tab <MenubarShortcut className="mt-7">⌘T</MenubarShortcut>
            </MenubarItem>
            <MenubarItem variant="destructive">Close</MenubarItem>
          </MenubarGroup>
          <MenubarSeparator className="mt-7" />
          <MenubarCheckboxItem defaultChecked className="mt-7">
            Always show bookmarks
          </MenubarCheckboxItem>
          <MenubarRadioGroup defaultValue="andy">
            <MenubarRadioItem value="andy" className="mt-7">
              Andy
            </MenubarRadioItem>
          </MenubarRadioGroup>
          <MenubarSub defaultOpen>
            <MenubarSubTrigger className="mt-7">Share</MenubarSubTrigger>
            <MenubarSubContent className="mt-7">
              <MenubarItem>Email link</MenubarItem>
            </MenubarSubContent>
          </MenubarSub>
        </MenubarContent>
      </MenubarMenu>
      <MenubarMenu>
        <MenubarTrigger>Edit</MenubarTrigger>
        <MenubarContent>
          <MenubarItem>Undo</MenubarItem>
        </MenubarContent>
      </MenubarMenu>
    </Menubar>
  )
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

async function open() {
  await render(<Example />)
  const [file] = all('menubar-trigger')
  await interact(() => file.click())
  return file
}

describe('Menubar', () => {
  it('renders the Base UI menubar with its classes and className last', async () => {
    await render(<Example />)
    const menubar = slot('menubar')!
    expect(menubar.getAttribute('role')).toBe('menubar')
    expect(menubar.getAttribute('class')).toBe(cn(styles.menubarClassName, 'mt-7'))
    const [file, edit] = all('menubar-trigger')
    expect(file.getAttribute('class')).toBe(cn(styles.menubarTriggerClassName, 'mt-7'))
    expect(edit.getAttribute('aria-expanded')).toBe('false')
    expect(slot('menubar-content')).toBe(null)
  })

  it('opens a menu on a click, with data-open and the data-side its slide-in keys on', async () => {
    const file = await open()
    expect(file.getAttribute('aria-expanded')).toBe('true')
    const content = slot('menubar-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.getAttribute('class')).toBe(
      cn(menu.dropdownMenuContentClassName, cn(styles.menubarContentClassName, 'mt-7')),
    )
  })

  it('highlights the item under the pointer with data-highlighted', async () => {
    await open()
    const close = all('menubar-item')[1]
    expect(close.hasAttribute('data-highlighted')).toBe(false)
    await interact(() => {
      close.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 20, clientY: 20 }))
    })
    expect(close.hasAttribute('data-highlighted')).toBe(true)
  })

  it.each([
    {
      slot: 'menubar-label',
      own: styles.menubarLabelClassName,
      base: menu.dropdownMenuLabelClassName,
    },
    {
      slot: 'menubar-item',
      own: styles.menubarItemClassName,
      base: menu.dropdownMenuItemClassName,
    },
    {
      slot: 'menubar-shortcut',
      own: styles.menubarShortcutClassName,
      base: menu.dropdownMenuShortcutClassName,
    },
    {
      slot: 'menubar-separator',
      own: styles.menubarSeparatorClassName,
      base: menu.dropdownMenuSeparatorClassName,
    },
    {
      slot: 'menubar-sub-trigger',
      own: styles.menubarSubTriggerClassName,
      base: menu.dropdownMenuSubTriggerClassName,
    },
  ])(
    'renders data-slot="$slot" with the dropdown-menu classes, its own and className',
    async (row) => {
      await open()
      expect(slot(row.slot)!.getAttribute('class')).toBe(cn(row.base, cn(row.own, 'mt-7')))
    },
  )

  it.each([
    { slot: 'menubar-checkbox-item', className: styles.menubarCheckboxItemClassName },
    { slot: 'menubar-radio-item', className: styles.menubarRadioItemClassName },
  ])('renders data-slot="$slot" checked, with its classes and className last', async (row) => {
    await open()
    const item = slot(row.slot)!
    expect(item.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
    expect(item.hasAttribute('data-checked')).toBe(true)
    const indicator = item.firstElementChild!
    expect(indicator.getAttribute('class')).toBe(styles.menubarItemIndicatorClassName)
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('marks the item variants and opens the sub-menu with the dropdown-menu sub classes', async () => {
    await open()
    const [newTab, close] = all('menubar-item')
    expect(newTab.getAttribute('data-variant')).toBe('default')
    expect(close.getAttribute('data-variant')).toBe('destructive')
    const sub = slot('menubar-sub-content')!
    expect(sub.hasAttribute('data-open')).toBe(true)
    expect(sub.getAttribute('class')).toBe(
      cn(
        menu.dropdownMenuContentClassName,
        cn(menu.dropdownMenuSubContentClassName, cn(styles.menubarSubContentClassName, 'mt-7')),
      ),
    )
  })
})
