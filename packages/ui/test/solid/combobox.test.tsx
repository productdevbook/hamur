import { For } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
  ComboboxValue,
} from '../../solid/combobox.tsx'
import * as styles from '../../styles/combobox.ts'
import { inputGroupClassName, inputGroupInputClassName } from '../../styles/input-group.ts'
import { inputClassName } from '../../styles/input.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const fruits = ['Apple', 'Banana', 'Cherry']

function Example(props: { open?: boolean; showClear?: boolean; value?: string }) {
  return (
    <Combobox items={fruits} defaultOpen={props.open} defaultValue={props.value}>
      <ComboboxInput placeholder="Fruit" class="mt-7" showClear={props.showClear} />
      <ComboboxContent>
        <ComboboxEmpty>No fruit found.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => <ComboboxItem value={item}>{item}</ComboboxItem>}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

function comboboxItems() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="combobox-item"]')]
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

describe('Combobox', () => {
  it('renders ComboboxInput as an Input Group with the Base UI input, a trigger and class on the group', async () => {
    await render(() => <Example />)
    const group = slot('input-group')!
    expect(group.getAttribute('class')).toBe(
      cn(inputGroupClassName, styles.comboboxInputClassName, 'mt-7'),
    )
    const input = group.querySelector('input')!
    expect(input.getAttribute('data-slot')).toBe('input-group-control')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('class')).toBe(cn(inputClassName, inputGroupInputClassName))
    const trigger = slot('input-group-button')!
    expect(trigger.classList).toContain('group-has-data-[slot=combobox-clear]/input-group:hidden')
    expect(trigger.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('combobox-clear')).toBe(null)
  })

  it('renders the clear button, an InputGroupButton, with showClear and a value', async () => {
    await render(() => <Example showClear value="Apple" />)
    const clear = slot('combobox-clear')!
    expect(clear.getAttribute('aria-label')).toBe('Clear selection')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.classList).toContain('size-6')
    expect(clear.querySelector('svg')!.getAttribute('class')).toBe(styles.comboboxIconClassName)
  })

  it('gives the popup parts their data-slot and classes while open', async () => {
    await render(() => <Example open />)
    const content = slot('combobox-content')!
    expect(content.getAttribute('class')).toBe(styles.comboboxContentClassName)
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-chips')).toBe('false')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.comboboxContentPositionerClassName,
    )
    expect(slot('combobox-list')!.getAttribute('class')).toBe(styles.comboboxListClassName)
    expect(comboboxItems().map((item) => item.textContent)).toEqual(fruits)
    expect(comboboxItems()[0].getAttribute('class')).toBe(styles.comboboxItemClassName)
  })

  it('filters as the user types, highlights with the arrow keys and selects with Enter', async () => {
    await render(() => <Example />)
    const input = slot('input-group-control') as HTMLInputElement
    await interact(() => {
      input.focus()
      type(input, 'an')
    })
    expect(comboboxItems().map((item) => item.textContent)).toEqual(['Banana'])
    const [banana] = comboboxItems()
    expect(banana.hasAttribute('data-highlighted')).toBe(false)

    await interact(() => press(input, 'ArrowDown'))
    expect(banana.hasAttribute('data-highlighted')).toBe(true)

    await interact(() => press(input, 'Enter'))
    expect(input.value).toBe('Banana')
  })

  it('marks the popup data-empty when nothing matches, which shows ComboboxEmpty', async () => {
    await render(() => <Example />)
    const input = slot('input-group-control') as HTMLInputElement
    await interact(() => {
      input.focus()
      type(input, 'zzz')
    })
    expect(comboboxItems()).toHaveLength(0)
    expect(slot('combobox-content')!.hasAttribute('data-empty')).toBe(true)
    const empty = slot('combobox-empty')!
    expect(empty.getAttribute('class')).toBe(styles.comboboxEmptyClassName)
    // Base UI's Empty is a live region; it appends a word joiner.
    expect(empty.textContent).toContain('No fruit found.')
  })

  it('renders groups, labels, separators and the value with their data-slot', async () => {
    await render(() => (
      <Combobox items={fruits} defaultValue="Apple" defaultOpen>
        <ComboboxValue />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxGroup>
              <ComboboxLabel>Fruits</ComboboxLabel>
              <ComboboxItem value="Apple">Apple</ComboboxItem>
            </ComboboxGroup>
            <ComboboxSeparator />
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    ))
    expect(slot('combobox-group')).not.toBe(null)
    expect(slot('combobox-label')!.getAttribute('class')).toBe(styles.comboboxLabelClassName)
    expect(slot('combobox-separator')!.getAttribute('class')).toBe(
      styles.comboboxSeparatorClassName,
    )
    const apple = slot('combobox-item')!
    expect(apple.hasAttribute('data-selected')).toBe(true)
    const indicator = apple.lastElementChild!
    expect(indicator.getAttribute('class')).toBe(styles.comboboxItemIndicatorClassName)
  })

  it('renders chips with a remove Button for a multiple combobox', async () => {
    await render(() => (
      <Combobox items={fruits} multiple defaultValue={['Apple']}>
        <ComboboxChips>
          <ComboboxValue>
            {(values: string[]) => (
              <For each={values}>{(value) => <ComboboxChip>{value}</ComboboxChip>}</For>
            )}
          </ComboboxValue>
          <ComboboxChipsInput />
        </ComboboxChips>
      </Combobox>
    ))
    expect(slot('combobox-chips')!.getAttribute('class')).toBe(styles.comboboxChipsClassName)
    const chip = slot('combobox-chip')!
    expect(chip.getAttribute('class')).toBe(styles.comboboxChipClassName)
    const remove = slot('combobox-chip-remove')!
    expect(remove.getAttribute('aria-label')).toBe('Remove item')
    expect(remove.classList).toContain('size-6')
    expect(remove.classList).toContain('-ml-1')
    expect(slot('combobox-chip-input')!.getAttribute('class')).toBe(
      styles.comboboxChipInputClassName,
    )
  })
})
