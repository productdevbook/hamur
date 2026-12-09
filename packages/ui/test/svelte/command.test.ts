import { afterEach, describe, expect, it } from 'vitest'
import { dialogContentClassName } from '../../styles/dialog.ts'
import * as styles from '../../styles/command.ts'
import { inputGroupClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import CommandDialogFixture from './fixtures/CommandDialogFixture.svelte'
import CommandFixture from './fixtures/CommandFixture.svelte'
import CommandPartsFixture from './fixtures/CommandPartsFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const groups = [
  { value: 'Suggestions', items: ['Calendar', 'Search Emoji', 'Calculator'] },
  { value: 'Settings', items: ['Profile', 'Billing', 'Settings'] },
]

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="command-item"]')]
}

// An item's label: its text without the shortcut's (Svelte puts an empty text node first, where
// React's test reads `firstChild`).
function label(item: HTMLElement) {
  const shortcut = item.querySelector('[data-slot="command-shortcut"]')
  return item.textContent!.replace(shortcut?.textContent ?? '', '').trim()
}

function texts() {
  return items().map(label)
}

function highlighted() {
  return items()
    .filter((item) => item.hasAttribute('data-highlighted'))
    .map(label)
}

// A typed edit: Base UI filters for an `InputEvent` with an `inputType` (autofill has none).
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

describe('Command', () => {
  it('renders the list inline, with no popup, and every part with its data-slot and classes', async () => {
    await mount(CommandFixture, { groups, class: 'mt-7' })
    const command = slot('command')!
    expect(command.getAttribute('class')).toBe(cn(styles.commandClassName, 'mt-7'))
    expect(document.querySelector('[role="dialog"], [data-side]')).toBe(null)
    expect(slot('command-input-wrapper')!.getAttribute('class')).toBe(
      styles.commandInputWrapperClassName,
    )
    expect(slot('input-group')!.getAttribute('class')).toBe(
      cn(inputGroupClassName, styles.commandInputGroupClassName),
    )
    const input = slot('command-input')!
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('class')).toBe(styles.commandInputClassName)
    expect(slot('input-group-addon')!.querySelector('svg')!.getAttribute('class')).toBe(
      styles.commandInputIconClassName,
    )
    const list = slot('command-list')!
    expect(command.contains(list)).toBe(true)
    expect(list.getAttribute('class')).toBe(styles.commandListClassName)
    expect(slot('command-group')!.getAttribute('class')).toBe(styles.commandGroupClassName)
    const heading = slot('command-group-heading')!
    expect(heading.textContent!.trim()).toBe('Suggestions')
    expect(heading.getAttribute('class')).toBe(styles.commandGroupHeadingClassName)
    expect(texts()).toEqual(groups.flatMap((group) => group.items))
    expect(items()[0].getAttribute('class')).toBe(styles.commandItemClassName)
    expect(items()[0].querySelector('svg')!.getAttribute('class')).toBe(
      styles.commandItemIconClassName,
    )
    expect(slot('command-shortcut')!.getAttribute('class')).toBe(styles.commandShortcutClassName)
    const empty = slot('command-empty')!
    expect(empty.getAttribute('class')).toBe(styles.commandEmptyClassName)
    expect(empty.textContent).toBe('')
  })

  it('keeps the inline list open with its first item highlighted before any typing', async () => {
    await mount(CommandFixture, { groups })
    const input = slot('command-input') as HTMLInputElement
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(highlighted()).toEqual(['Calendar'])
  })

  it('filters as the user types and keeps the first match highlighted, then ArrowDown moves it', async () => {
    await mount(CommandFixture, { groups })
    const input = slot('command-input') as HTMLInputElement
    await interact(() => {
      input.focus()
      type(input, 'cal')
    })
    expect(texts()).toEqual(['Calendar', 'Calculator'])
    expect(document.querySelectorAll('[data-slot="command-group"]')).toHaveLength(1)
    expect(highlighted()).toEqual(['Calendar'])

    await interact(() => press(input, 'ArrowDown'))
    expect(highlighted()).toEqual(['Calculator'])
  })

  it('shows CommandEmpty when nothing matches', async () => {
    await mount(CommandFixture, { groups })
    const input = slot('command-input') as HTMLInputElement
    expect(slot('command-empty')!.textContent).toBe('')
    await interact(() => {
      input.focus()
      type(input, 'zzz')
    })
    expect(items()).toEqual([])
    expect(slot('command-empty')!.textContent).toBe('No results found.')
  })

  // Without `items` on `Command`, `CommandList` renders its children once (static parts).
  it('merges class last on the parts', async () => {
    await mount(CommandPartsFixture)
    for (const [name, className] of [
      ['command-input', styles.commandInputClassName],
      ['command-empty', styles.commandEmptyClassName],
      ['command-list', styles.commandListClassName],
      ['command-group', styles.commandGroupClassName],
      ['command-item', styles.commandItemClassName],
      ['command-shortcut', styles.commandShortcutClassName],
      ['command-separator', styles.commandSeparatorClassName],
    ]) {
      expect(slot(name)!.getAttribute('class'), name).toBe(cn(className, 'mt-7'))
    }
    expect(slot('command-group-heading')).toBe(null)
  })

  it('CommandDialog renders the command in a Dialog with a hidden title and no close button', async () => {
    await mount(CommandDialogFixture, { groups })
    const content = slot('dialog-content')!
    expect(content.getAttribute('role')).toBe('dialog')
    expect(content.getAttribute('class')).toBe(
      cn(dialogContentClassName, styles.commandDialogContentClassName, 'mt-7'),
    )
    expect(content.contains(slot('command'))).toBe(true)
    expect(slot('dialog-close')).toBe(null)
    const header = slot('dialog-header')!
    expect(header.classList).toContain('sr-only')
    expect(slot('dialog-title')!.textContent).toBe('Command Palette')
    expect(slot('dialog-description')!.textContent).toBe('Search for a command to run...')
  })
})
