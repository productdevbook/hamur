import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../../angular/dropdown-menu/dropdown-menu.ts'
import * as styles from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
]

const EXTRA = `[class]="'mt-7'"`

function example(options: { open?: boolean; subOpen?: boolean; content?: string } = {}) {
  return `
    <ng-container uiDropdownMenu [defaultOpen]="${options.open ?? false}">
      <button uiDropdownMenuTrigger>Open</button>
      <ng-template uiDropdownMenuPortal>
        <div uiDropdownMenuContent ${options.content ?? ''} ${EXTRA}>
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuLabel inset ${EXTRA}>Account</div>
            <div uiDropdownMenuItem ${EXTRA}>
              Profile
              <span uiDropdownMenuShortcut ${EXTRA}>⌘P</span>
            </div>
            <div uiDropdownMenuItem variant="destructive">Delete</div>
            <div uiDropdownMenuItem disabled>Billing</div>
          </div>
          <div uiDropdownMenuSeparator ${EXTRA}></div>
          <div uiDropdownMenuCheckboxItem defaultChecked ${EXTRA}>Status bar</div>
          <div uiDropdownMenuRadioGroup defaultValue="top">
            <div uiDropdownMenuRadioItem value="top" ${EXTRA}>Top</div>
            <div uiDropdownMenuRadioItem value="bottom">Bottom</div>
          </div>
          <ng-container uiDropdownMenuSub [defaultOpen]="${options.subOpen ?? false}">
            <div uiDropdownMenuSubTrigger ${EXTRA}>More</div>
            <ng-template uiDropdownMenuPortal>
              <div uiDropdownMenuSubContent ${EXTRA}>
                <div uiDropdownMenuItem>Share</div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      </ng-template>
    </ng-container>
  `
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

describe('DropdownMenu', () => {
  it('renders the trigger alone while closed', async () => {
    await renderTemplate(parts, example())
    expect(slot('dropdown-menu-trigger')!.tagName).toBe('BUTTON')
    expect(slot('dropdown-menu-content')).toBe(null)
  })

  it('opens on a click, with data-open and the data-side its slide-in keys on', async () => {
    await renderTemplate(parts, example())
    const trigger = slot('dropdown-menu-trigger')!
    trigger.click()
    const content = await mounted('dropdown-menu-content')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.getAttribute('data-align')).toBe('start')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('highlights the item ArrowDown moves to, which gets data-highlighted and focus', async () => {
    await renderTemplate(parts, example({ open: true }))
    await mounted('dropdown-menu-content')
    const [profile, destructive] = all('dropdown-menu-item')
    expect(profile.hasAttribute('data-highlighted')).toBe(false)
    press(slot('dropdown-menu-content')!, 'ArrowDown')
    await vi.waitFor(async () => {
      await flush()
      expect(profile.hasAttribute('data-highlighted')).toBe(true)
    })
    expect(document.activeElement).toBe(profile)
    press(profile, 'ArrowDown')
    await vi.waitFor(async () => {
      await flush()
      expect(destructive.hasAttribute('data-highlighted')).toBe(true)
    })
    expect(profile.hasAttribute('data-highlighted')).toBe(false)
  })

  it('gives the popup and its positioner their classes, class last', async () => {
    await renderTemplate(parts, example({ open: true }))
    const content = await mounted('dropdown-menu-content')
    expect(classes(content)).toEqual(classesOf(cn(styles.dropdownMenuContentClassName, 'mt-7')))
    expect(classes(content.parentElement!)).toEqual(
      classesOf(styles.dropdownMenuContentPositionerClassName),
    )
  })

  it.each([
    { name: "React's sideOffset of 4 unbound", attributes: '', offset: 4 },
    { name: 'a bound sideOffset', attributes: '[sideOffset]="3"', offset: 3 },
  ])('places the popup with $name', async ({ attributes, offset }) => {
    await renderTemplate(parts, example({ open: true, content: attributes }))
    const positioner = await placed(() => slot('dropdown-menu-content')?.parentElement ?? null)
    expect(sideOffsetOf(positioner)).toBe(offset)
  })

  it.each([
    { slot: 'dropdown-menu-label', className: styles.dropdownMenuLabelClassName },
    { slot: 'dropdown-menu-item', className: styles.dropdownMenuItemClassName },
    { slot: 'dropdown-menu-shortcut', className: styles.dropdownMenuShortcutClassName },
    { slot: 'dropdown-menu-separator', className: styles.dropdownMenuSeparatorClassName },
    { slot: 'dropdown-menu-checkbox-item', className: styles.dropdownMenuCheckboxItemClassName },
    { slot: 'dropdown-menu-radio-item', className: styles.dropdownMenuRadioItemClassName },
    { slot: 'dropdown-menu-sub-trigger', className: styles.dropdownMenuSubTriggerClassName },
  ])('renders data-slot="$slot" with its classes, class last', async (row) => {
    await renderTemplate(parts, example({ open: true }))
    expect(classes(await mounted(row.slot))).toEqual(classesOf(cn(row.className, 'mt-7')))
  })

  it('marks the group, the inset label and the item variants', async () => {
    await renderTemplate(parts, example({ open: true }))
    await mounted('dropdown-menu-content')
    expect(slot('dropdown-menu-group')!.getAttribute('role')).toBe('group')
    expect(slot('dropdown-menu-label')!.getAttribute('data-inset')).toBe('true')
    const [profile, destructive, billing] = all('dropdown-menu-item')
    expect(profile.getAttribute('data-variant')).toBe('default')
    expect(destructive.getAttribute('data-variant')).toBe('destructive')
    expect(billing.hasAttribute('data-disabled')).toBe(true)
    expect(profile.hasAttribute('data-inset')).toBe(false)
  })

  it('renders the check of the checked checkbox and radio items in their indicator spans', async () => {
    await renderTemplate(parts, example({ open: true }))
    const checkbox = await mounted('dropdown-menu-checkbox-item')
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    const indicator = slot('dropdown-menu-checkbox-item-indicator')!
    expect(classes(indicator)).toEqual(classesOf(styles.dropdownMenuItemIndicatorClassName))
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    const [top, bottom] = all('dropdown-menu-radio-item')
    expect(top.hasAttribute('data-checked')).toBe(true)
    expect(bottom.hasAttribute('data-checked')).toBe(false)
    const radioIndicators = all('dropdown-menu-radio-item-indicator')
    expect(radioIndicators[0].querySelector('svg')).not.toBe(null)
    expect(radioIndicators[1].querySelector('svg')).toBe(null)
  })

  it('checks a checkbox item on a click', async () => {
    await renderTemplate(parts, example({ open: true }))
    const checkbox = await mounted('dropdown-menu-checkbox-item')
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    checkbox.click()
    await flush()
    expect(checkbox.hasAttribute('data-checked')).toBe(false)
  })

  it('renders the sub-trigger chevron and the sub-menu popup with the content classes under its own', async () => {
    await renderTemplate(parts, example({ open: true, subOpen: true }))
    const trigger = await mounted('dropdown-menu-sub-trigger')
    const chevron = trigger.querySelector('svg')!
    expect(classes(chevron)).toEqual(classesOf(styles.dropdownMenuSubTriggerIconClassName))
    expect(chevron.getAttribute('aria-hidden')).toBe('true')
    const sub = await mounted('dropdown-menu-sub-content')
    expect(classes(sub)).toEqual(
      classesOf(
        cn(styles.dropdownMenuContentClassName, cn(styles.dropdownMenuSubContentClassName, 'mt-7')),
      ),
    )
    expect(sub.hasAttribute('data-open')).toBe(true)
    expect(sub.getAttribute('data-side')).toBe('right')
    expect(classes(sub.parentElement!)).toEqual(
      classesOf(styles.dropdownMenuContentPositionerClassName),
    )
  })
})
