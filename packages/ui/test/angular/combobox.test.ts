import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { ComboboxPortal } from '@hamur/ui-angular/combobox'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
  ComboboxValue,
  useComboboxAnchor,
} from '../../angular/combobox/combobox.ts'
import * as styles from '../../styles/combobox.ts'
import { inputGroupClassName, inputGroupInputClassName } from '../../styles/input-group.ts'
import { inputClassName } from '../../styles/input.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxPortal,
  ComboboxSeparator,
  ComboboxValue,
]

const fruits = ['Apple', 'Banana', 'Cherry']
const items = `['Apple', 'Banana', 'Cherry']`

function example(options: { open?: boolean; input?: string; value?: string } = {}) {
  const value = options.value ? ` defaultValue="${options.value}"` : ''
  return `
    <ng-container uiCombobox [items]="${items}" [defaultOpen]="${options.open ?? false}"${value}>
      <div uiComboboxInput placeholder="Fruit" [class]="'mt-7'" ${options.input ?? ''}></div>
      <ng-template hamurComboboxPortal>
        <div uiComboboxContent>
          <div uiComboboxEmpty>No fruit found.</div>
          <div uiComboboxList>
            <ng-template uiComboboxCollection let-item>
              <div uiComboboxItem [value]="item">{{ item }}</div>
            </ng-template>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `
}

function comboboxItems() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="combobox-item"]')]
}

/** The text of an item without the indicator's. */
function itemText(item: Element) {
  return item.firstChild!.textContent!.trim()
}

// A typed edit: Base UI opens the popup only for an `InputEvent` with an `inputType` (autofill
// has none).
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

/** Waits for the portal's popup, which mounts after a pass. */
async function content() {
  return vi.waitFor(async () => {
    await flush()
    const element = slot('combobox-content')
    expect(element).not.toBe(null)
    return element!
  })
}

describe('Combobox', () => {
  it('renders ComboboxInput as an Input Group with the Base UI input, a trigger and class on the group', async () => {
    await renderTemplate(parts, example())
    const group = slot('input-group')!
    expect(classes(group)).toEqual(
      classesOf(cn(inputGroupClassName, styles.comboboxInputClassName, 'mt-7')),
    )
    expect(group.getAttribute('role')).toBe('group')
    const input = group.querySelector('input')!
    expect(input.getAttribute('data-slot')).toBe('input-group-control')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('placeholder')).toBe('Fruit')
    expect(classes(input)).toEqual(classesOf(cn(inputClassName, inputGroupInputClassName)))
    const trigger = slot('input-group-button')!
    expect(trigger.classList).toContain('group-has-data-[slot=combobox-clear]/input-group:hidden')
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(trigger.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('combobox-clear')).toBe(null)
  })

  it('renders the clear button, an InputGroupButton, with showClear and a value', async () => {
    await renderTemplate(parts, example({ input: 'showClear', value: 'Apple' }))
    const clear = slot('combobox-clear')!
    expect(clear.getAttribute('aria-label')).toBe('Clear selection')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.classList).toContain('size-6')
    expect(classes(clear.querySelector('svg')!)).toEqual(classesOf(styles.comboboxIconClassName))
  })

  it('gives the popup parts their data-slot and classes while open', async () => {
    await renderTemplate(parts, example({ open: true }))
    const popup = await content()
    expect(classes(popup)).toEqual(classesOf(styles.comboboxContentClassName))
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-chips')).toBe('false')
    expect(classes(popup.parentElement!)).toEqual(
      classesOf(styles.comboboxContentPositionerClassName),
    )
    expect(classes(slot('combobox-list')!)).toEqual(classesOf(styles.comboboxListClassName))
    expect(comboboxItems().map(itemText)).toEqual(fruits)
    expect(classes(comboboxItems()[0])).toEqual(classesOf(styles.comboboxItemClassName))
  })

  it('filters as the user types, highlights with the arrow keys and selects with Enter', async () => {
    await renderTemplate(parts, example())
    const input = slot('input-group-control') as HTMLInputElement
    input.focus()
    type(input, 'an')
    await content()
    await flush()
    expect(comboboxItems().map(itemText)).toEqual(['Banana'])
    const [banana] = comboboxItems()
    expect(banana.hasAttribute('data-highlighted')).toBe(false)

    press(input, 'ArrowDown')
    await flush()
    expect(banana.hasAttribute('data-highlighted')).toBe(true)

    press(input, 'Enter')
    await flush()
    expect(input.value).toBe('Banana')
  })

  it('marks the popup data-empty when nothing matches, which shows ComboboxEmpty', async () => {
    await renderTemplate(parts, example())
    const input = slot('input-group-control') as HTMLInputElement
    input.focus()
    type(input, 'zzz')
    const popup = await content()
    await flush()
    expect(comboboxItems()).toHaveLength(0)
    expect(popup.hasAttribute('data-empty')).toBe(true)
    const empty = slot('combobox-empty')!
    expect(classes(empty)).toEqual(classesOf(styles.comboboxEmptyClassName))
    // Base UI's Empty is a live region; it appends a word joiner.
    expect(empty.textContent).toContain('No fruit found.')
  })

  it('renders groups, labels, separators and the value with their data-slot', async () => {
    await renderTemplate(
      parts,
      `<ng-container uiCombobox [items]="${items}" defaultValue="Apple" [defaultOpen]="true">
        <span uiComboboxValue data-testid="value"></span>
        <ng-template hamurComboboxPortal>
          <div uiComboboxContent>
            <div uiComboboxList>
              <div uiComboboxGroup>
                <div uiComboboxLabel>Fruits</div>
                <div uiComboboxItem value="Apple">Apple</div>
              </div>
              <div uiComboboxSeparator></div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    )
    await content()
    expect(document.querySelector('[data-testid="value"]')!.textContent).toBe('Apple')
    expect(slot('combobox-group')).not.toBe(null)
    expect(classes(slot('combobox-label')!)).toEqual(classesOf(styles.comboboxLabelClassName))
    expect(classes(slot('combobox-separator')!)).toEqual(
      classesOf(styles.comboboxSeparatorClassName),
    )
    const apple = slot('combobox-item')!
    expect(apple.hasAttribute('data-selected')).toBe(true)
    const indicator = apple.lastElementChild!
    expect(classes(indicator)).toEqual(classesOf(styles.comboboxItemIndicatorClassName))
  })

  it('renders chips with a remove Button for a multiple combobox', async () => {
    await renderTemplate(
      parts,
      `<ng-container uiCombobox [items]="${items}" [multiple]="true" [defaultValue]="['Apple']">
        <div uiComboboxChips>
          @for (value of ['Apple']; track value) {
            <div uiComboboxChip>{{ value }}</div>
          }
          <input uiComboboxChipsInput />
        </div>
      </ng-container>`,
    )
    expect(classes(slot('combobox-chips')!)).toEqual(classesOf(styles.comboboxChipsClassName))
    const chip = slot('combobox-chip')!
    expect(classes(chip)).toEqual(classesOf(styles.comboboxChipClassName))
    const remove = slot('combobox-chip-remove')!
    expect(remove.getAttribute('aria-label')).toBe('Remove item')
    expect(remove.classList).toContain('size-6')
    expect(remove.classList).toContain('-ml-1')
    expect(classes(slot('combobox-chip-input')!)).toEqual(
      classesOf(styles.comboboxChipInputClassName),
    )
  })

  it('anchors the popup to the chips through useComboboxAnchor, which sets data-chips', async () => {
    const anchor = useComboboxAnchor()
    expect(anchor.current).toBe(null)
    const Host = Component({
      selector: 'ui-combobox-anchor-host',
      imports: parts,
      template: `<ng-container uiCombobox [items]="${items}" [multiple]="true" [defaultOpen]="true">
        <div uiComboboxChips [ref]="anchor"><input uiComboboxChipsInput /></div>
        <ng-template hamurComboboxPortal>
          <div uiComboboxContent [anchor]="anchor">
            <div uiComboboxList>
              <div uiComboboxItem value="Apple">Apple</div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })(
      class {
        anchor = anchor
      },
    ) as Type<object>
    await render(Host)
    expect(anchor.current).toBe(slot('combobox-chips'))
    expect((await content()).getAttribute('data-chips')).toBe('true')
    unmountAll()
    expect(anchor.current).toBe(null)
  })

  it.each([
    {
      name: "React's align start and sideOffset of 6 unbound",
      attributes: '',
      align: 'start',
      offset: 6,
    },
    {
      name: 'a bound align and sideOffset',
      attributes: ` align="end" [sideOffset]="3"`,
      align: 'end',
      offset: 3,
    },
  ])('places the popup with $name', async ({ attributes, align, offset }) => {
    await renderTemplate(
      parts,
      `<ng-container uiCombobox [items]="${items}" [defaultOpen]="true">
        <div uiComboboxInput placeholder="Fruit"></div>
        <ng-template hamurComboboxPortal>
          <div uiComboboxContent${attributes}><div uiComboboxList></div></div>
        </ng-template>
      </ng-container>`,
    )
    const positioner = await placed(() => slot('combobox-content')?.parentElement ?? null)
    expect(positioner.getAttribute('data-align')).toBe(align)
    expect(sideOffsetOf(positioner)).toBe(offset)
  })
})
