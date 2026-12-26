import { h, nextTick, shallowRef } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/combobox.ts'
import { inputGroupClassName, inputGroupInputClassName } from '../../styles/input-group.ts'
import { inputClassName } from '../../styles/input.ts'
import { cn } from '../../styles/utils.ts'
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
} from '../../vue/combobox'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'
import ComboboxChipsAnchor from './sfc/ComboboxChipsAnchor.vue'
import ComboboxListItemSlot from './sfc/ComboboxListItemSlot.vue'

afterEach(unmountAll)

const fruits = ['Apple', 'Banana', 'Cherry']

// The items go through ComboboxCollection, whose slot Base UI calls with each item. ComboboxList's
// `item` slot is the other form (the SFC tests below); its default slot is content, rendered once.
function example(props: { open?: boolean; showClear?: boolean; value?: string } = {}) {
  return h(Combobox, { items: fruits, defaultOpen: props.open, defaultValue: props.value }, () => [
    h(ComboboxInput, { placeholder: 'Fruit', class: 'mt-7', showClear: props.showClear }),
    h(ComboboxContent, null, () => [
      h(ComboboxEmpty, null, () => 'No fruit found.'),
      h(ComboboxList, null, () =>
        h(ComboboxCollection, null, {
          default: (item: string) => h(ComboboxItem, { key: item, value: item }, () => item),
        }),
      ),
    ]),
  ])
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
    await render(() => example())
    const group = slot('input-group')!
    expect(group.getAttribute('class')).toBe(
      cn(inputGroupClassName, styles.comboboxInputClassName, 'mt-7'),
    )
    const input = group.querySelector('input')!
    expect(input.getAttribute('data-slot')).toBe('input-group-control')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('placeholder')).toBe('Fruit')
    expect(input.getAttribute('class')).toBe(cn(inputClassName, inputGroupInputClassName))
    const trigger = slot('input-group-button')!
    expect(trigger.classList).toContain('group-has-data-[slot=combobox-clear]/input-group:hidden')
    expect(trigger.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('combobox-clear')).toBe(null)
  })

  it('renders the clear button, an InputGroupButton, with showClear and a value', async () => {
    await render(() => example({ showClear: true, value: 'Apple' }))
    const clear = slot('combobox-clear')!
    expect(clear.getAttribute('aria-label')).toBe('Clear selection')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.classList).toContain('size-6')
    expect(clear.querySelector('svg')!.getAttribute('class')).toBe(styles.comboboxIconClassName)
  })

  it('gives the popup parts their data-slot and classes while open', async () => {
    await render(() => example({ open: true }))
    await vi.waitFor(() => expect(slot('combobox-content')).not.toBe(null))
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
    await render(() => example())
    const input = slot('input-group-control') as HTMLInputElement
    input.focus()
    type(input, 'an')
    await vi.waitFor(() =>
      expect(comboboxItems().map((item) => item.textContent)).toEqual(['Banana']),
    )
    const [banana] = comboboxItems()
    expect(banana.hasAttribute('data-highlighted')).toBe(false)

    press(input, 'ArrowDown')
    await vi.waitFor(() => expect(banana.hasAttribute('data-highlighted')).toBe(true))

    press(input, 'Enter')
    await vi.waitFor(() => expect(input.value).toBe('Banana'))
  })

  it('marks the popup data-empty when nothing matches, which shows ComboboxEmpty', async () => {
    await render(() => example())
    const input = slot('input-group-control') as HTMLInputElement
    input.focus()
    type(input, 'zzz')
    await vi.waitFor(() => expect(slot('combobox-content')!.hasAttribute('data-empty')).toBe(true))
    expect(comboboxItems()).toHaveLength(0)
    const empty = slot('combobox-empty')!
    expect(empty.getAttribute('class')).toBe(styles.comboboxEmptyClassName)
    // Base UI's Empty is a live region; it appends a word joiner.
    expect(empty.textContent).toContain('No fruit found.')
  })

  it('renders groups, labels, separators and the value with their data-slot', async () => {
    await render(() =>
      h(Combobox, { items: fruits, defaultValue: 'Apple', defaultOpen: true }, () => [
        h('span', { 'data-testid': 'value' }, [h(ComboboxValue)]),
        h(ComboboxContent, null, () =>
          h(ComboboxList, null, () => [
            h(ComboboxGroup, null, () => [
              h(ComboboxLabel, null, () => 'Fruits'),
              h(ComboboxItem, { value: 'Apple' }, () => 'Apple'),
            ]),
            h(ComboboxSeparator),
          ]),
        ),
      ]),
    )
    await vi.waitFor(() => expect(slot('combobox-group')).not.toBe(null))
    expect(document.querySelector('[data-testid="value"]')!.textContent).toBe('Apple')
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
    await render(() =>
      h(Combobox, { items: fruits, multiple: true, defaultValue: ['Apple'] }, () =>
        h(ComboboxChips, null, () => [
          h(ComboboxValue, null, {
            default: (values: string[]) =>
              values.map((value) => h(ComboboxChip, { key: value }, () => value)),
          }),
          h(ComboboxChipsInput),
        ]),
      ),
    )
    expect(slot('combobox-chips')!.getAttribute('class')).toBe(styles.comboboxChipsClassName)
    const chip = slot('combobox-chip')!
    expect(chip.getAttribute('class')).toBe(styles.comboboxChipClassName)
    expect(chip.textContent).toBe('Apple')
    const remove = slot('combobox-chip-remove')!
    expect(remove.getAttribute('aria-label')).toBe('Remove item')
    expect(remove.classList).toContain('size-6')
    expect(remove.classList).toContain('-ml-1')
    expect(slot('combobox-chip-input')!.getAttribute('class')).toBe(
      styles.comboboxChipInputClassName,
    )

    remove.click()
    await vi.waitFor(() => expect(slot('combobox-chip')).toBe(null))
  })

  it('positions the content against the chips that useComboboxAnchor holds', async () => {
    const anchor = useComboboxAnchor()
    await render(() =>
      h(Combobox, { items: fruits, multiple: true, defaultOpen: true }, () => [
        h(ComboboxChips, { ref: anchor }, () => h(ComboboxChipsInput)),
        h(ComboboxContent, { anchor }, () =>
          h(ComboboxList, null, () => h(ComboboxItem, { value: 'Apple' }, () => 'Apple')),
        ),
      ]),
    )
    await vi.waitFor(() => expect(slot('combobox-content')).not.toBe(null))
    // The ref holds the ComboboxChips instance, whose `$el` is the chips element.
    expect((anchor.value as { $el: HTMLElement | null }).$el).toBe(slot('combobox-chips'))
    expect(slot('combobox-content')!.getAttribute('data-chips')).toBe('true')
  })

  it("follows v-model:value, the Base UI combobox's model", async () => {
    const value = shallowRef<string | null>('Apple')
    await render(() =>
      h(
        Combobox,
        {
          items: fruits,
          value: value.value,
          'onUpdate:value': (next: string | null) => {
            value.value = next
          },
        },
        () => [
          h(ComboboxInput, { showClear: true }),
          h(ComboboxContent, null, () =>
            h(ComboboxList, null, () =>
              h(ComboboxCollection, null, {
                default: (item: string) => h(ComboboxItem, { key: item, value: item }, () => item),
              }),
            ),
          ),
        ],
      ),
    )
    const input = slot('input-group-control') as HTMLInputElement
    expect(input.value).toBe('Apple')
    value.value = 'Cherry'
    await nextTick()
    await vi.waitFor(() => expect(input.value).toBe('Cherry'))
    slot('combobox-clear')!.click()
    await vi.waitFor(() => expect(value.value).toBe(null))
  })
})

// Compiled templates: a slot from a template carries no arity, so these show what h() cannot.
describe('Combobox in a template', () => {
  it("renders ComboboxList's #item slot once for each item", async () => {
    await render(() => h(ComboboxListItemSlot))
    await vi.waitFor(() => expect(comboboxItems()).toHaveLength(3))
    expect(comboboxItems().map((item) => item.textContent)).toEqual(['Apple', 'Banana', 'Cherry'])
    expect(slot('combobox-list')!.getAttribute('class')).toBe(styles.comboboxListClassName)
  })

  it('positions the content against <ComboboxChips ref="anchor"> from useComboboxAnchor', async () => {
    // jsdom has no layout: the chips get a 123px-wide box, which the positioner reads as its anchor.
    const original = HTMLElement.prototype.getBoundingClientRect
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.getAttribute('data-slot') === 'combobox-chips'
        ? ({
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            right: 123,
            bottom: 20,
            width: 123,
            height: 20,
          } as DOMRect)
        : original.call(this)
    })
    let exposed: { anchor: { $el: HTMLElement | null } | null } | null = null
    await render(() =>
      h(ComboboxChipsAnchor, {
        ref: (instance: unknown) => {
          exposed = instance as typeof exposed
        },
      }),
    )
    await vi.waitFor(() => expect(slot('combobox-content')).not.toBe(null))
    expect(exposed!.anchor!.$el).toBe(slot('combobox-chips'))
    const positioner = slot('combobox-content')!.parentElement!
    await vi.waitFor(() =>
      expect(positioner.style.getPropertyValue('--anchor-width')).toBe('123px'),
    )
    vi.restoreAllMocks()
  })
})
