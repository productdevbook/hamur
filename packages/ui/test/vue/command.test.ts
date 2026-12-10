import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dialogContentClassName } from '../../styles/dialog.ts'
import * as styles from '../../styles/command.ts'
import { inputGroupClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '../../vue/command'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'
import CommandListItemSlot from './sfc/CommandListItemSlot.vue'

afterEach(unmountAll)

const groups = [
  { value: 'Suggestions', items: ['Calendar', 'Search Emoji', 'Calculator'] },
  { value: 'Settings', items: ['Profile', 'Billing', 'Settings'] },
]

type Group = (typeof groups)[number]

// CommandList's `item` slot is called with each filtered group, as React's function child.
function palette(props: { class?: string } = {}) {
  return h(Command, { items: groups, class: props.class }, () => [
    h(CommandInput, { placeholder: 'Type a command or search...' }),
    h(CommandEmpty, null, () => 'No results found.'),
    h(CommandList, null, {
      item: (group: Group) =>
        h(CommandGroup, { key: group.value, items: group.items, heading: group.value }, () =>
          group.items.map((item) =>
            h(CommandItem, { key: item, value: item }, () => [
              item,
              item === 'Profile' ? h(CommandShortcut, null, () => '⌘P') : null,
            ]),
          ),
        ),
    }),
  ])
}

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="command-item"]')]
}

// An item's own text: Vue's fragment of its slot starts with an empty text anchor, and the
// shortcut and check icon come after.
function label(item: HTMLElement) {
  return [...item.childNodes].find((node) => node.nodeType === 3 && node.textContent)!.textContent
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
async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  await nextTick()
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

describe('Command', () => {
  it('renders the list inline, with no popup, and every part with its data-slot and classes', async () => {
    await render(() => palette({ class: 'mt-7' }))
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
    expect(input.getAttribute('placeholder')).toBe('Type a command or search...')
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
    await render(() => palette())
    const input = slot('command-input') as HTMLInputElement
    expect(input.getAttribute('aria-expanded')).toBe('true')
    await vi.waitFor(() => expect(highlighted()).toEqual(['Calendar']))
  })

  it('filters as the user types and keeps the first match highlighted, then ArrowDown moves it', async () => {
    await render(() => palette())
    const input = slot('command-input') as HTMLInputElement
    input.focus()
    await type(input, 'cal')
    await vi.waitFor(() => expect(texts()).toEqual(['Calendar', 'Calculator']))
    expect(document.querySelectorAll('[data-slot="command-group"]')).toHaveLength(1)
    await vi.waitFor(() => expect(highlighted()).toEqual(['Calendar']))

    press(input, 'ArrowDown')
    await vi.waitFor(() => expect(highlighted()).toEqual(['Calculator']))
  })

  it('is inline: Escape in the input does not ask the always-open list to close', async () => {
    const onOpenChange = vi.fn()
    await render(() =>
      h(Command, { items: ['Calendar'], onOpenChange }, () => [
        h(CommandInput),
        h(CommandList, null, () => h(CommandItem, { value: 'Calendar' }, () => 'Calendar')),
      ]),
    )
    const input = slot('command-input') as HTMLInputElement
    input.focus()
    press(input, 'Escape')
    await nextTick()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })

  it('shows CommandEmpty when nothing matches', async () => {
    await render(() => palette())
    const input = slot('command-input') as HTMLInputElement
    expect(slot('command-empty')!.textContent).toBe('')
    input.focus()
    await type(input, 'zzz')
    await vi.waitFor(() => expect(items()).toEqual([]))
    expect(slot('command-empty')!.textContent).toBe('No results found.')
  })

  it("renders CommandList's item slot from a template (#item)", async () => {
    await render(() => h(CommandListItemSlot))
    expect(texts()).toEqual(['Calendar', 'Calculator'])
    expect(slot('command-group-heading')!.textContent!.trim()).toBe('Suggestions')
  })

  it('merges class last on the parts', async () => {
    await render(() =>
      h(Command, { items: ['Calendar'] }, () => [
        h(CommandInput, { class: 'mt-7' }),
        h(CommandEmpty, { class: 'mt-7' }),
        h(CommandList, { class: 'mt-7' }, () => [
          h(CommandGroup, { class: 'mt-7' }, () =>
            h(CommandItem, { value: 'Calendar', class: 'mt-7' }, () => [
              'Calendar',
              h(CommandShortcut, { class: 'mt-7' }, () => '⌘C'),
            ]),
          ),
          h(CommandSeparator, { class: 'mt-7' }),
        ]),
      ]),
    )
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
    await render(() => h(CommandDialog, { defaultOpen: true, class: 'mt-7' }, () => palette()))
    await vi.waitFor(() => expect(slot('dialog-content')).not.toBe(null))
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
