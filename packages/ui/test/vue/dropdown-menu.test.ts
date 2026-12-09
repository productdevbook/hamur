import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../../vue/dropdown-menu'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

function example(props: { open?: boolean; subOpen?: boolean } = {}) {
  return h(DropdownMenu, { defaultOpen: props.open }, () => [
    h(DropdownMenuTrigger, null, () => 'Open'),
    h(DropdownMenuContent, { class: 'mt-7' }, () => [
      h(DropdownMenuGroup, null, () => [
        h(DropdownMenuLabel, { inset: true, class: 'mt-7' }, () => 'Account'),
        h(DropdownMenuItem, { class: 'mt-7' }, () => [
          'Profile',
          h(DropdownMenuShortcut, { class: 'mt-7' }, () => '⌘P'),
        ]),
        h(DropdownMenuItem, { variant: 'destructive' }, () => 'Delete'),
        h(DropdownMenuItem, { disabled: true }, () => 'Billing'),
      ]),
      h(DropdownMenuSeparator, { class: 'mt-7' }),
      h(DropdownMenuCheckboxItem, { defaultChecked: true, class: 'mt-7' }, () => 'Status bar'),
      h(DropdownMenuRadioGroup, { defaultValue: 'top' }, () => [
        h(DropdownMenuRadioItem, { value: 'top', class: 'mt-7' }, () => 'Top'),
        h(DropdownMenuRadioItem, { value: 'bottom' }, () => 'Bottom'),
      ]),
      h(DropdownMenuSub, { defaultOpen: props.subOpen }, () => [
        h(DropdownMenuSubTrigger, { class: 'mt-7' }, () => 'More'),
        h(DropdownMenuSubContent, { class: 'mt-7' }, () =>
          h(DropdownMenuItem, null, () => 'Share'),
        ),
      ]),
    ]),
  ])
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

async function renderOpen(props: { subOpen?: boolean } = {}) {
  await render(() => example({ open: true, ...props }))
  await vi.waitFor(() => expect(slot('dropdown-menu-content')).not.toBe(null))
  await settle()
}

describe('DropdownMenu', () => {
  it('renders the trigger alone while closed', async () => {
    await render(() => example())
    expect(slot('dropdown-menu-trigger')!.tagName).toBe('BUTTON')
    expect(slot('dropdown-menu-content')).toBe(null)
  })

  it('opens on a click, with data-open and the data-side its slide-in keys on', async () => {
    await render(() => example())
    const trigger = slot('dropdown-menu-trigger')!
    trigger.click()
    await vi.waitFor(() => expect(slot('dropdown-menu-content')).not.toBe(null))
    await settle()
    const content = slot('dropdown-menu-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.getAttribute('data-align')).toBe('start')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('highlights the item ArrowDown moves to, which gets data-highlighted and focus', async () => {
    await renderOpen()
    const [profile, destructive] = all('dropdown-menu-item')
    expect(profile.hasAttribute('data-highlighted')).toBe(false)
    press(slot('dropdown-menu-content')!, 'ArrowDown')
    await settle()
    expect(profile.hasAttribute('data-highlighted')).toBe(true)
    expect(document.activeElement).toBe(profile)
    press(profile, 'ArrowDown')
    await settle()
    expect(destructive.hasAttribute('data-highlighted')).toBe(true)
    expect(profile.hasAttribute('data-highlighted')).toBe(false)
  })

  it('gives the popup and its positioner their classes, class last', async () => {
    await renderOpen()
    const content = slot('dropdown-menu-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.dropdownMenuContentClassName, 'mt-7'))
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.dropdownMenuContentPositionerClassName,
    )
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
    await renderOpen()
    expect(slot(row.slot)!.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })

  it('marks the group, the inset label and the item variants', async () => {
    await renderOpen()
    expect(slot('dropdown-menu-group')!.getAttribute('role')).toBe('group')
    expect(slot('dropdown-menu-label')!.getAttribute('data-inset')).toBe('true')
    const [profile, destructive, billing] = all('dropdown-menu-item')
    expect(profile.getAttribute('data-variant')).toBe('default')
    expect(destructive.getAttribute('data-variant')).toBe('destructive')
    expect(billing.hasAttribute('data-disabled')).toBe(true)
    // An absent `inset` stays absent, not Vue's `false` for a boolean prop.
    expect(profile.hasAttribute('data-inset')).toBe(false)
  })

  it('renders the check of the checked checkbox and radio items in their indicator spans', async () => {
    await renderOpen()
    const checkbox = slot('dropdown-menu-checkbox-item')!
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    const indicator = slot('dropdown-menu-checkbox-item-indicator')!
    expect(indicator.getAttribute('class')).toBe(styles.dropdownMenuItemIndicatorClassName)
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    const [top, bottom] = all('dropdown-menu-radio-item')
    expect(top.hasAttribute('data-checked')).toBe(true)
    expect(bottom.hasAttribute('data-checked')).toBe(false)
    const radioIndicators = all('dropdown-menu-radio-item-indicator')
    expect(radioIndicators[0].querySelector('svg')).not.toBe(null)
    expect(radioIndicators[1].querySelector('svg')).toBe(null)
  })

  it('unchecks a checked checkbox item on a click', async () => {
    await renderOpen()
    const checkbox = slot('dropdown-menu-checkbox-item')!
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    checkbox.click()
    await settle()
    expect(checkbox.hasAttribute('data-checked')).toBe(false)
  })

  it('renders the sub-trigger chevron and the sub-menu popup with the content classes under its own', async () => {
    await renderOpen({ subOpen: true })
    const trigger = slot('dropdown-menu-sub-trigger')!
    const chevron = trigger.querySelector('svg')!
    expect(chevron.getAttribute('class')).toBe(styles.dropdownMenuSubTriggerIconClassName)
    expect(chevron.getAttribute('aria-hidden')).toBe('true')
    await vi.waitFor(() => expect(slot('dropdown-menu-sub-content')).not.toBe(null))
    await settle()
    const sub = slot('dropdown-menu-sub-content')!
    expect(sub.getAttribute('class')).toBe(
      cn(styles.dropdownMenuContentClassName, cn(styles.dropdownMenuSubContentClassName, 'mt-7')),
    )
    expect(sub.hasAttribute('data-open')).toBe(true)
    expect(sub.getAttribute('data-side')).toBe('right')
  })
})
