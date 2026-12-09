import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as menu from '../../styles/dropdown-menu.ts'
import * as styles from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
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
} from '../../vue/menubar'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

function example() {
  return h(Menubar, { class: 'mt-7' }, () => [
    h(MenubarMenu, null, () => [
      h(MenubarTrigger, { class: 'mt-7' }, () => 'File'),
      h(MenubarContent, { class: 'mt-7' }, () => [
        h(MenubarGroup, null, () => [
          h(MenubarLabel, { class: 'mt-7' }, () => 'Recent'),
          h(MenubarItem, { class: 'mt-7' }, () => [
            'New Tab ',
            h(MenubarShortcut, { class: 'mt-7' }, () => '⌘T'),
          ]),
          h(MenubarItem, { variant: 'destructive' }, () => 'Close'),
        ]),
        h(MenubarSeparator, { class: 'mt-7' }),
        h(
          MenubarCheckboxItem,
          { defaultChecked: true, class: 'mt-7' },
          () => 'Always show bookmarks',
        ),
        h(MenubarRadioGroup, { defaultValue: 'andy' }, () =>
          h(MenubarRadioItem, { value: 'andy', class: 'mt-7' }, () => 'Andy'),
        ),
        h(MenubarSub, { defaultOpen: true }, () => [
          h(MenubarSubTrigger, { class: 'mt-7' }, () => 'Share'),
          h(MenubarSubContent, { class: 'mt-7' }, () => h(MenubarItem, null, () => 'Email link')),
        ]),
      ]),
    ]),
    h(MenubarMenu, null, () => [
      h(MenubarTrigger, null, () => 'Edit'),
      h(MenubarContent, null, () => h(MenubarItem, null, () => 'Undo')),
    ]),
  ])
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

async function open() {
  await render(example)
  const [file] = all('menubar-trigger')
  file.click()
  await vi.waitFor(() => expect(slot('menubar-sub-content')).not.toBe(null))
  await settle()
  return file
}

describe('Menubar', () => {
  it('renders the Base UI menubar with its classes and class last', async () => {
    await render(example)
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
    close.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 20, clientY: 20 }))
    await settle()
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
  ])('renders data-slot="$slot" with the dropdown-menu classes, its own and class', async (row) => {
    await open()
    expect(slot(row.slot)!.getAttribute('class')).toBe(cn(row.base, cn(row.own, 'mt-7')))
  })

  it.each([
    { slot: 'menubar-checkbox-item', className: styles.menubarCheckboxItemClassName },
    { slot: 'menubar-radio-item', className: styles.menubarRadioItemClassName },
  ])('renders data-slot="$slot" checked, with its classes and class last', async (row) => {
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
