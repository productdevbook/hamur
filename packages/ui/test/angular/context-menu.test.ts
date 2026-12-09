import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '../../angular/context-menu/context-menu.ts'
import * as styles from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
]

const EXTRA = `[class]="'mt-7'"`

const example = `
  <ng-container uiContextMenu>
    <div uiContextMenuTrigger ${EXTRA}>Right click here</div>
    <ng-template uiContextMenuPortal>
      <div uiContextMenuContent ${EXTRA}>
        <div uiContextMenuGroup>
          <div uiContextMenuLabel ${EXTRA}>Actions</div>
          <div uiContextMenuItem ${EXTRA}>
            Back
            <span uiContextMenuShortcut ${EXTRA}>⌘[</span>
          </div>
          <div uiContextMenuItem variant="destructive">Delete</div>
        </div>
        <div uiContextMenuSeparator ${EXTRA}></div>
        <div uiContextMenuCheckboxItem defaultChecked ${EXTRA}>Show bookmarks</div>
        <div uiContextMenuRadioGroup defaultValue="pedro">
          <div uiContextMenuRadioItem value="pedro" ${EXTRA}>Pedro</div>
        </div>
        <ng-container uiContextMenuSub [defaultOpen]="true">
          <div uiContextMenuSubTrigger ${EXTRA}>More tools</div>
          <ng-template uiContextMenuPortal>
            <div uiContextMenuSubContent>
              <div uiContextMenuItem>Save page</div>
            </div>
          </ng-template>
        </ng-container>
      </div>
    </ng-template>
  </ng-container>
`

function contextMenu(target: Element) {
  target.dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }),
  )
}

function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

async function open() {
  await renderTemplate(parts, example)
  const trigger = slot('context-menu-trigger')!
  contextMenu(trigger)
  await mounted('context-menu-content')
  return trigger
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

describe('ContextMenu', () => {
  it('renders the trigger with select-none and class, and no popup while closed', async () => {
    await renderTemplate(parts, example)
    const trigger = slot('context-menu-trigger')!
    expect(classes(trigger)).toEqual(classesOf(cn(styles.contextMenuTriggerClassName, 'mt-7')))
    expect(slot('context-menu-content')).toBe(null)
  })

  it('opens on a context menu event, with data-open and the data-side its slide-in keys on', async () => {
    await open()
    const content = all('context-menu-content')[0]
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('right')
    expect(content.getAttribute('data-align')).toBe('start')
    expect(classes(content)).toEqual(classesOf(cn(styles.contextMenuContentClassName, 'mt-7')))
    expect(classes(content.parentElement!)).toEqual(
      classesOf(styles.contextMenuContentPositionerClassName),
    )
  })

  it('highlights an item under the pointer with data-highlighted', async () => {
    await open()
    const [back] = all('context-menu-item')
    expect(back.hasAttribute('data-highlighted')).toBe(false)
    back.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 20, clientY: 20 }))
    await vi.waitFor(async () => {
      await flush()
      expect(back.hasAttribute('data-highlighted')).toBe(true)
    })
  })

  it.each([
    { slot: 'context-menu-label', className: styles.contextMenuLabelClassName },
    { slot: 'context-menu-item', className: styles.contextMenuItemClassName },
    { slot: 'context-menu-shortcut', className: styles.contextMenuShortcutClassName },
    { slot: 'context-menu-separator', className: styles.contextMenuSeparatorClassName },
    { slot: 'context-menu-checkbox-item', className: styles.contextMenuCheckboxItemClassName },
    { slot: 'context-menu-radio-item', className: styles.contextMenuRadioItemClassName },
    { slot: 'context-menu-sub-trigger', className: styles.contextMenuSubTriggerClassName },
  ])('renders data-slot="$slot" with its classes, class last', async (row) => {
    await open()
    expect(classes(slot(row.slot)!)).toEqual(classesOf(cn(row.className, 'mt-7')))
  })

  it('marks the item variants and checks the checked items', async () => {
    await open()
    const [back, destructive] = all('context-menu-item')
    expect(back.getAttribute('data-variant')).toBe('default')
    expect(destructive.getAttribute('data-variant')).toBe('destructive')
    const checkbox = slot('context-menu-checkbox-item')!
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    const indicator = checkbox.firstElementChild!
    expect(classes(indicator)).toEqual(classesOf(styles.contextMenuItemIndicatorClassName))
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('context-menu-radio-item')!.hasAttribute('data-checked')).toBe(true)
  })

  it('opens the sub-menu to the right with the content classes and shadow-lg', async () => {
    await open()
    const chevron = slot('context-menu-sub-trigger')!.querySelector('svg')!
    expect(classes(chevron)).toEqual(classesOf(styles.contextMenuSubTriggerIconClassName))
    const sub = await mounted('context-menu-sub-content')
    expect(classes(sub)).toEqual(
      classesOf(cn(styles.contextMenuContentClassName, styles.contextMenuSubContentClassName)),
    )
    expect(sub.hasAttribute('data-open')).toBe(true)
    expect(sub.getAttribute('data-side')).toBe('right')
  })
})
