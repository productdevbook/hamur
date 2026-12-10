import { For, Show } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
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
} from '../../solid/command.tsx'
import { dialogContentClassName } from '../../styles/dialog.ts'
import * as styles from '../../styles/command.ts'
import { inputGroupClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const groups = [
  { value: 'Suggestions', items: ['Calendar', 'Search Emoji', 'Calculator'] },
  { value: 'Settings', items: ['Profile', 'Billing', 'Settings'] },
]

function Palette(props: { class?: string }) {
  return (
    <Command items={groups} class={props.class}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandEmpty>No results found.</CommandEmpty>
      <CommandList>
        {(group: (typeof groups)[number]) => (
          <CommandGroup items={group.items} heading={group.value}>
            <For each={group.items}>
              {(item) => (
                <CommandItem value={item}>
                  {item}
                  <Show when={item === 'Profile'}>
                    <CommandShortcut>⌘P</CommandShortcut>
                  </Show>
                </CommandItem>
              )}
            </For>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  )
}

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="command-item"]')]
}

function texts() {
  return items().map((item) => item.firstChild!.textContent)
}

function highlighted() {
  return items()
    .filter((item) => item.hasAttribute('data-highlighted'))
    .map((item) => item.firstChild!.textContent)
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
    await render(() => <Palette class="mt-7" />)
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
    expect(heading.textContent).toBe('Suggestions')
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
    await render(() => <Palette />)
    const input = slot('command-input') as HTMLInputElement
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(highlighted()).toEqual(['Calendar'])
  })

  it('filters as the user types and keeps the first match highlighted, then ArrowDown moves it', async () => {
    await render(() => <Palette />)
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
    await render(() => <Palette />)
    const input = slot('command-input') as HTMLInputElement
    expect(slot('command-empty')!.textContent).toBe('')
    await interact(() => {
      input.focus()
      type(input, 'zzz')
    })
    expect(items()).toEqual([])
    expect(slot('command-empty')!.textContent).toBe('No results found.')
  })

  it('merges class last on the parts', async () => {
    await render(() => (
      <Command items={['Calendar']}>
        <CommandInput class="mt-7" />
        <CommandEmpty class="mt-7" />
        <CommandList class="mt-7">
          <CommandGroup class="mt-7">
            <CommandItem value="Calendar" class="mt-7">
              Calendar
              <CommandShortcut class="mt-7">⌘C</CommandShortcut>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator class="mt-7" />
        </CommandList>
      </Command>
    ))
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
    await render(() => (
      <CommandDialog defaultOpen class="mt-7">
        <Palette />
      </CommandDialog>
    ))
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

  it('lets Escape in the inline input reach CommandDialog, which closes', async () => {
    await render(() => (
      <CommandDialog defaultOpen>
        <Palette />
      </CommandDialog>
    ))
    const input = slot('command-input') as HTMLInputElement
    await interact(() => input.focus())
    expect(slot('dialog-content')).not.toBe(null)
    await interact(() => press(input, 'Escape'))
    expect(slot('dialog-content')).toBe(null)
  })
})
