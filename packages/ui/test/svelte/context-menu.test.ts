import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'
import ContextMenuFixture from './fixtures/ContextMenuFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

function contextMenu(target: Element) {
  target.dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }),
  )
}

async function open() {
  await mount(ContextMenuFixture)
  const trigger = slot('context-menu-trigger')!
  await interact(() => contextMenu(trigger))
  return trigger
}

function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

describe('ContextMenu', () => {
  it('renders the trigger with select-none and class, and no popup while closed', async () => {
    await mount(ContextMenuFixture)
    const trigger = slot('context-menu-trigger')!
    expect(trigger.getAttribute('class')).toBe(cn(styles.contextMenuTriggerClassName, 'mt-7'))
    expect(slot('context-menu-content')).toBe(null)
  })

  it('opens on a context menu event, with data-open and the data-side its slide-in keys on', async () => {
    await open()
    const content = all('context-menu-content')[0]
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('right')
    expect(content.getAttribute('class')).toBe(cn(styles.contextMenuContentClassName, 'mt-7'))
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.contextMenuContentPositionerClassName,
    )
  })

  it('highlights an item under the pointer with data-highlighted', async () => {
    await open()
    const [back] = all('context-menu-item')
    expect(back.hasAttribute('data-highlighted')).toBe(false)
    await interact(() => {
      back.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 20, clientY: 20 }))
    })
    expect(back.hasAttribute('data-highlighted')).toBe(true)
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
    expect(slot(row.slot)!.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })

  it('marks the item variants and checks the checked items', async () => {
    await open()
    const [back, destructive] = all('context-menu-item')
    expect(back.getAttribute('data-variant')).toBe('default')
    expect(destructive.getAttribute('data-variant')).toBe('destructive')
    const checkbox = slot('context-menu-checkbox-item')!
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    const indicator = checkbox.firstElementChild!
    expect(indicator.getAttribute('class')).toBe(styles.contextMenuItemIndicatorClassName)
    expect(indicator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('context-menu-radio-item')!.hasAttribute('data-checked')).toBe(true)
  })

  it('opens the sub-menu to the right with the content classes and shadow-lg', async () => {
    await open()
    const chevron = slot('context-menu-sub-trigger')!.querySelector('svg')!
    expect(chevron.getAttribute('class')).toBe(styles.contextMenuSubTriggerIconClassName)
    const sub = slot('context-menu-sub-content')!
    expect(sub.getAttribute('class')).toBe(
      cn(styles.contextMenuContentClassName, styles.contextMenuSubContentClassName),
    )
    expect(sub.hasAttribute('data-open')).toBe(true)
    expect(sub.getAttribute('data-side')).toBe('right')
  })
})
