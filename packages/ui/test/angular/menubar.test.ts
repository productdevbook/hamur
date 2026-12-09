import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarPortal,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from '../../angular/menubar/menubar.ts'
import * as menu from '../../styles/dropdown-menu.ts'
import * as styles from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarPortal,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
]

const EXTRA = `[class]="'mt-7'"`

function example(content = '') {
  return `
    <div uiMenubar ${EXTRA}>
      <ng-container uiMenubarMenu>
        <button uiMenubarTrigger ${EXTRA}>File</button>
        <ng-template uiMenubarPortal>
          <div uiMenubarContent ${content} ${EXTRA}>
            <div uiMenubarGroup>
              <div uiMenubarLabel ${EXTRA}>Recent</div>
              <div uiMenubarItem ${EXTRA}>New Tab <span uiMenubarShortcut ${EXTRA}>⌘T</span></div>
              <div uiMenubarItem variant="destructive">Close</div>
            </div>
            <div uiMenubarSeparator ${EXTRA}></div>
            <div uiMenubarCheckboxItem defaultChecked ${EXTRA}>Always show bookmarks</div>
            <div uiMenubarRadioGroup defaultValue="andy">
              <div uiMenubarRadioItem value="andy" ${EXTRA}>Andy</div>
            </div>
            <ng-container uiMenubarSub [defaultOpen]="true">
              <div uiMenubarSubTrigger ${EXTRA}>Share</div>
              <ng-template uiMenubarPortal>
                <div uiMenubarSubContent ${EXTRA}><div uiMenubarItem>Email link</div></div>
              </ng-template>
            </ng-container>
          </div>
        </ng-template>
      </ng-container>
      <ng-container uiMenubarMenu>
        <button uiMenubarTrigger>Edit</button>
        <ng-template uiMenubarPortal>
          <div uiMenubarContent><div uiMenubarItem>Undo</div></div>
        </ng-template>
      </ng-container>
    </div>
  `
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

async function open(content = '') {
  await renderTemplate(parts, example(content))
  const [file] = all('menubar-trigger')
  file.click()
  await mounted('menubar-content')
  return file
}

describe('Menubar', () => {
  it('renders the Base UI menubar with its classes and class last', async () => {
    await renderTemplate(parts, example())
    const menubar = slot('menubar')!
    expect(menubar.getAttribute('role')).toBe('menubar')
    expect(classes(menubar)).toEqual(classesOf(cn(styles.menubarClassName, 'mt-7')))
    const [file, edit] = all('menubar-trigger')
    expect(classes(file)).toEqual(classesOf(cn(styles.menubarTriggerClassName, 'mt-7')))
    expect(edit.getAttribute('aria-expanded')).toBe('false')
    expect(slot('menubar-content')).toBe(null)
  })

  it('opens a menu on a click, with data-open and the data-side its slide-in keys on', async () => {
    const file = await open()
    expect(file.getAttribute('aria-expanded')).toBe('true')
    const content = slot('menubar-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.getAttribute('data-align')).toBe('start')
    expect(classes(content)).toEqual(
      classesOf(cn(menu.dropdownMenuContentClassName, cn(styles.menubarContentClassName, 'mt-7'))),
    )
    expect(classes(content.parentElement!)).toEqual(
      classesOf(menu.dropdownMenuContentPositionerClassName),
    )
  })

  it.each([
    { name: "React's sideOffset of 8 unbound", attributes: '', offset: 8 },
    { name: 'a bound sideOffset', attributes: '[sideOffset]="3"', offset: 3 },
  ])('places the menu with $name', async ({ attributes, offset }) => {
    await open(attributes)
    const positioner = await placed(() => slot('menubar-content')?.parentElement ?? null)
    expect(sideOffsetOf(positioner)).toBe(offset)
  })

  it('highlights the item under the pointer with data-highlighted', async () => {
    await open()
    const close = all('menubar-item')[1]
    expect(close.hasAttribute('data-highlighted')).toBe(false)
    close.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 20, clientY: 20 }))
    await vi.waitFor(async () => {
      await flush()
      expect(close.hasAttribute('data-highlighted')).toBe(true)
    })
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
    expect(classes(slot(row.slot)!)).toEqual(classesOf(cn(row.base, cn(row.own, 'mt-7'))))
  })

  it.each([
    { slot: 'menubar-checkbox-item', className: styles.menubarCheckboxItemClassName },
    { slot: 'menubar-radio-item', className: styles.menubarRadioItemClassName },
  ])('renders data-slot="$slot" checked, with its classes and class last', async (row) => {
    await open()
    const item = slot(row.slot)!
    expect(classes(item)).toEqual(classesOf(cn(row.className, 'mt-7')))
    expect(item.hasAttribute('data-checked')).toBe(true)
    const indicator = item.firstElementChild!
    expect(classes(indicator)).toEqual(classesOf(styles.menubarItemIndicatorClassName))
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('marks the item variants and opens the sub-menu with the dropdown-menu sub classes', async () => {
    await open()
    const [newTab, close] = all('menubar-item')
    expect(newTab.getAttribute('data-variant')).toBe('default')
    expect(close.getAttribute('data-variant')).toBe('destructive')
    expect(slot('menubar-group')!.getAttribute('role')).toBe('group')
    expect(slot('menubar-sub-trigger')!.querySelector('svg')).not.toBe(null)
    const sub = await mounted('menubar-sub-content')
    expect(sub.hasAttribute('data-open')).toBe(true)
    expect(sub.getAttribute('data-side')).toBe('right')
    expect(classes(sub)).toEqual(
      classesOf(
        cn(
          menu.dropdownMenuContentClassName,
          cn(menu.dropdownMenuSubContentClassName, cn(styles.menubarSubContentClassName, 'mt-7')),
        ),
      ),
    )
  })
})
