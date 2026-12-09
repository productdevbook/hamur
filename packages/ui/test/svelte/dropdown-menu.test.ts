import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'
import DropdownMenuFixture from './fixtures/DropdownMenuFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

describe('DropdownMenu', () => {
  it('renders the trigger alone while closed', async () => {
    await mount(DropdownMenuFixture)
    expect(slot('dropdown-menu-trigger')!.tagName).toBe('BUTTON')
    expect(slot('dropdown-menu-content')).toBe(null)
  })

  it('opens on a click, with data-open and the data-side its slide-in keys on', async () => {
    await mount(DropdownMenuFixture)
    const trigger = slot('dropdown-menu-trigger')!
    await interact(() => trigger.click())
    const content = slot('dropdown-menu-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.getAttribute('data-align')).toBe('start')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('highlights the item ArrowDown moves to, which gets data-highlighted and focus', async () => {
    await mount(DropdownMenuFixture, { open: true })
    const [profile, destructive] = all('dropdown-menu-item')
    expect(profile.hasAttribute('data-highlighted')).toBe(false)
    await interact(() => press(slot('dropdown-menu-content')!, 'ArrowDown'))
    expect(profile.hasAttribute('data-highlighted')).toBe(true)
    expect(document.activeElement).toBe(profile)
    await interact(() => press(profile, 'ArrowDown'))
    expect(destructive.hasAttribute('data-highlighted')).toBe(true)
    expect(profile.hasAttribute('data-highlighted')).toBe(false)
  })

  it('gives the popup and its positioner their classes, class last', async () => {
    await mount(DropdownMenuFixture, { open: true })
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
    await mount(DropdownMenuFixture, { open: true })
    expect(slot(row.slot)!.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })

  it('marks the group, the inset label and the item variants', async () => {
    await mount(DropdownMenuFixture, { open: true })
    expect(slot('dropdown-menu-group')!.getAttribute('role')).toBe('group')
    expect(slot('dropdown-menu-label')!.getAttribute('data-inset')).toBe('true')
    const [profile, destructive, billing] = all('dropdown-menu-item')
    expect(profile.getAttribute('data-variant')).toBe('default')
    expect(destructive.getAttribute('data-variant')).toBe('destructive')
    expect(billing.hasAttribute('data-disabled')).toBe(true)
    expect(profile.hasAttribute('data-inset')).toBe(false)
  })

  it('renders the check of the checked checkbox and radio items in their indicator spans', async () => {
    await mount(DropdownMenuFixture, { open: true })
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
    await mount(DropdownMenuFixture, { open: true })
    const checkbox = slot('dropdown-menu-checkbox-item')!
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    await interact(() => checkbox.click())
    expect(checkbox.hasAttribute('data-checked')).toBe(false)
  })

  it('renders the sub-trigger chevron and the sub-menu popup with the content classes under its own', async () => {
    await mount(DropdownMenuFixture, { open: true })
    const trigger = slot('dropdown-menu-sub-trigger')!
    expect(slot('dropdown-menu-sub-content')).toBe(null)
    await interact(() => trigger.focus())
    await interact(() => press(trigger, 'ArrowRight'))
    const chevron = trigger.querySelector('svg')!
    expect(chevron.getAttribute('class')).toBe(styles.dropdownMenuSubTriggerIconClassName)
    expect(chevron.getAttribute('aria-hidden')).toBe('true')
    const sub = slot('dropdown-menu-sub-content')!
    expect(sub.getAttribute('class')).toBe(
      cn(styles.dropdownMenuContentClassName, cn(styles.dropdownMenuSubContentClassName, 'mt-7')),
    )
    expect(sub.hasAttribute('data-open')).toBe(true)
    expect(sub.getAttribute('data-side')).toBe('right')
  })
})
