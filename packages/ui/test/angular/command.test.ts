import { Component } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
} from '../../angular/command/command.ts'
import * as styles from '../../styles/command.ts'
import { dialogContentClassName, dialogHeaderClassName } from '../../styles/dialog.ts'
import { inputGroupClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
]

const groups = `[
  { value: 'Suggestions', items: ['Calendar', 'Search Emoji', 'Calculator'] },
  { value: 'Settings', items: ['Profile', 'Billing', 'Settings'] },
]`
const allItems = ['Calendar', 'Search Emoji', 'Calculator', 'Profile', 'Billing', 'Settings']

/** The palette of React's test; `commandClass` is bound on `uiCommand`. */
function palette(commandClass = '') {
  const bound = commandClass ? ` [class]="'${commandClass}'"` : ''
  return `
    <div uiCommand [items]="${groups}"${bound}>
      <div uiCommandInput placeholder="Type a command or search..."></div>
      <div uiCommandEmpty>No results found.</div>
      <div uiCommandList>
        <ng-template let-group>
          <div uiCommandGroup [items]="group.items" [heading]="group.value">
            @for (item of group.items; track item) {
              <div uiCommandItem [value]="item">{{ item }}@if (item === 'Profile') {<span uiCommandShortcut>⌘P</span>}</div>
            }
          </div>
        </ng-template>
      </div>
    </div>
  `
}

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="command-item"]')]
}

/** An item's own text, without the shortcut's. */
function itemText(item: Element) {
  return item.firstChild!.textContent!.trim()
}

function texts() {
  return items().map(itemText)
}

function highlighted() {
  return items()
    .filter((item) => item.hasAttribute('data-highlighted'))
    .map(itemText)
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

/** Waits for the list to show `expected`, as the items render after a pass. */
async function shows(expected: string[]) {
  await vi.waitFor(async () => {
    await flush()
    expect(texts()).toEqual(expected)
  })
}

describe('Command', () => {
  it('renders the list inline, with no popup, and every part with its data-slot and classes', async () => {
    await renderTemplate(parts, palette('mt-7'))
    await shows(allItems)
    const command = slot('command')!
    expect(classes(command)).toEqual(classesOf(cn(styles.commandClassName, 'mt-7')))
    expect(document.querySelector('[role="dialog"], [data-side]')).toBe(null)
    expect(classes(slot('command-input-wrapper')!)).toEqual(
      classesOf(styles.commandInputWrapperClassName),
    )
    expect(classes(slot('input-group')!)).toEqual(
      classesOf(cn(inputGroupClassName, styles.commandInputGroupClassName)),
    )
    const input = slot('command-input')!
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('placeholder')).toBe('Type a command or search...')
    expect(classes(input)).toEqual(classesOf(styles.commandInputClassName))
    const icon = slot('input-group-addon')!.querySelector('svg')!
    expect(icon.getAttribute('class')).toBe(styles.commandInputIconClassName)
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    const list = slot('command-list')!
    expect(command.contains(list)).toBe(true)
    expect(classes(list)).toEqual(classesOf(styles.commandListClassName))
    expect(classes(slot('command-group')!)).toEqual(classesOf(styles.commandGroupClassName))
    const heading = slot('command-group-heading')!
    expect(heading.textContent).toBe('Suggestions')
    expect(classes(heading)).toEqual(classesOf(styles.commandGroupHeadingClassName))
    expect(classes(items()[0])).toEqual(classesOf(styles.commandItemClassName))
    expect(items()[0].querySelector('svg')!.getAttribute('class')).toBe(
      styles.commandItemIconClassName,
    )
    expect(classes(slot('command-shortcut')!)).toEqual(classesOf(styles.commandShortcutClassName))
    const empty = slot('command-empty')!
    expect(classes(empty)).toEqual(classesOf(styles.commandEmptyClassName))
    expect(empty.textContent).toBe('')
  })

  it('keeps the inline list open with its first item highlighted before any typing', async () => {
    await renderTemplate(parts, palette())
    await shows(allItems)
    const input = slot('command-input') as HTMLInputElement
    expect(input.getAttribute('aria-expanded')).toBe('true')
    await vi.waitFor(async () => {
      await flush()
      expect(highlighted()).toEqual(['Calendar'])
    })
  })

  it('filters as the user types and keeps the first match highlighted, then ArrowDown moves it', async () => {
    await renderTemplate(parts, palette())
    await shows(allItems)
    const input = slot('command-input') as HTMLInputElement
    input.focus()
    type(input, 'cal')
    await shows(['Calendar', 'Calculator'])
    expect(document.querySelectorAll('[data-slot="command-group"]')).toHaveLength(1)
    await vi.waitFor(async () => {
      await flush()
      expect(highlighted()).toEqual(['Calendar'])
    })

    press(input, 'ArrowDown')
    await flush()
    expect(highlighted()).toEqual(['Calculator'])
  })

  it('stays open: typing or Escape in the input does not ask to open or close the list', async () => {
    const onOpenChange = vi.fn()
    @Component({
      selector: 'ui-command-escape-host',
      imports: [Command, CommandInput, CommandItem, CommandList],
      template: `<div uiCommand [items]="items" (openChange)="onOpenChange($event.open)">
        <div uiCommandInput></div>
        <div uiCommandList>
          <ng-template let-item
            ><div uiCommandItem [value]="item">{{ item }}</div></ng-template
          >
        </div>
      </div>`,
    })
    class Host {
      items = ['Calendar', 'Calculator']
      onOpenChange = onOpenChange
    }
    await render(Host)
    await shows(['Calendar', 'Calculator'])
    const input = slot('command-input') as HTMLInputElement
    input.focus()
    // A closed list asks to open on typing; an inline one asks to close on Escape.
    type(input, 'cal')
    await shows(['Calendar', 'Calculator'])
    press(input, 'Escape')
    await flush()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })

  it('shows CommandEmpty when nothing matches', async () => {
    await renderTemplate(parts, palette())
    await shows(allItems)
    const input = slot('command-input') as HTMLInputElement
    expect(slot('command-empty')!.textContent).toBe('')
    input.focus()
    type(input, 'zzz')
    await shows([])
    // Base UI's empty part adds a word joiner for a while, so a live region announces the text.
    expect(slot('command-empty')!.textContent!.replace('\u2060', '').trim()).toBe(
      'No results found.',
    )
  })

  // A bound class goes to the `class` input alone (`parts.ts`); a static one Angular also writes
  // on the host.
  it('merges class last on the parts', async () => {
    await renderTemplate(
      parts,
      `<div uiCommand [items]="['Calendar']">
        <div uiCommandInput [class]="'mt-7'"></div>
        <div uiCommandEmpty [class]="'mt-7'"></div>
        <div uiCommandList [class]="'mt-7'">
          <div uiCommandGroup [class]="'mt-7'">
            <div uiCommandItem value="Calendar" [class]="'mt-7'">
              Calendar
              <span uiCommandShortcut [class]="'mt-7'">⌘C</span>
            </div>
          </div>
          <div uiCommandSeparator [class]="'mt-7'"></div>
        </div>
      </div>`,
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
      expect(classes(slot(name)!), name).toEqual(classesOf(cn(className, 'mt-7')))
    }
    expect(classes(slot('command-input-wrapper')!)).toEqual(
      classesOf(styles.commandInputWrapperClassName),
    )
    expect(slot('command-group-heading')).toBe(null)
  })

  it('CommandDialog renders the command in a Dialog with a hidden title and no close button', async () => {
    await renderTemplate(
      parts,
      `<div uiCommandDialog [defaultOpen]="true" [class]="'mt-7'">${palette()}</div>`,
    )
    const content = await vi.waitFor(async () => {
      await flush()
      const element = slot('dialog-content')
      expect(element).not.toBe(null)
      return element!
    })
    expect(content.getAttribute('role')).toBe('dialog')
    expect(classes(content)).toEqual(
      classesOf(cn(dialogContentClassName, styles.commandDialogContentClassName, 'mt-7')),
    )
    expect(content.contains(slot('command'))).toBe(true)
    expect(slot('dialog-close')).toBe(null)
    const header = slot('dialog-header')!
    expect(classes(header)).toEqual(
      classesOf(cn(dialogHeaderClassName, styles.commandDialogHeaderClassName)),
    )
    expect(header.classList).toContain('sr-only')
    expect(slot('dialog-title')!.textContent).toBe('Command Palette')
    expect(slot('dialog-description')!.textContent).toBe('Search for a command to run...')
    expect(content.getAttribute('aria-labelledby')).toBe(slot('dialog-title')!.id)
    await shows(allItems)
  })
})
