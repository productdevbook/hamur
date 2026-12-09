import { h, nextTick, shallowRef } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '../../vue/select'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const items = [
  { label: 'Apple', value: 'apple' },
  { label: 'Banana', value: 'banana' },
  { label: 'Cherry', value: 'cherry', disabled: true },
]

function example(props: { open?: boolean; size?: 'sm' | 'default'; class?: string } = {}) {
  return h(Select, { items, defaultOpen: props.open }, () => [
    h(SelectTrigger, { size: props.size, class: props.class }, () =>
      h(SelectValue, { placeholder: 'Pick a fruit' }),
    ),
    h(SelectContent, { class: 'mt-7' }, () => [
      h(SelectGroup, null, () => [
        h(SelectLabel, null, () => 'Fruits'),
        ...items.map((item) =>
          h(
            SelectItem,
            { key: item.value, value: item.value, disabled: item.disabled },
            () => item.label,
          ),
        ),
      ]),
      h(SelectSeparator),
    ]),
  ])
}

function selectItems() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
}

describe('Select', () => {
  it('renders the trigger with its classes, data-size and a hidden chevron, class last', async () => {
    await render(() => example({ size: 'sm', class: 'mt-7' }))
    const trigger = slot('select-trigger')!
    expect(trigger.getAttribute('class')).toBe(cn(styles.selectTriggerClassName, 'mt-7'))
    expect(trigger.getAttribute('data-size')).toBe('sm')
    const value = slot('select-value')!
    expect(value.getAttribute('class')).toBe(styles.selectValueClassName)
    expect(value.textContent).toBe('Pick a fruit')
    // Base UI marks the empty select, which the muted text keys on.
    expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    const icon = trigger.querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toBe(styles.selectTriggerIconClassName)
  })

  it('gives every popup part its data-slot and classes while open', async () => {
    await render(() => example({ open: true }))
    await vi.waitFor(() => expect(slot('select-content')).not.toBe(null))
    const content = slot('select-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.selectContentClassName, 'mt-7'))
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-align-trigger')).toBe('true')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.selectContentPositionerClassName,
    )
    expect(slot('select-group')!.getAttribute('class')).toBe(styles.selectGroupClassName)
    expect(slot('select-label')!.getAttribute('class')).toBe(styles.selectLabelClassName)
    expect(slot('select-separator')!.getAttribute('class')).toBe(styles.selectSeparatorClassName)
    expect(selectItems()).toHaveLength(3)
    expect(selectItems()[0].getAttribute('class')).toBe(styles.selectItemClassName)
    expect(selectItems()[2].hasAttribute('data-disabled')).toBe(true)
  })

  it('opens from the trigger and selects an item, which shows its label', async () => {
    await render(() => example())
    const trigger = slot('select-trigger')!
    expect(slot('select-content')).toBe(null)
    trigger.click()
    await vi.waitFor(() => expect(slot('select-content')).not.toBe(null))
    expect(slot('select-content')!.hasAttribute('data-open')).toBe(true)

    selectItems()[1].click()
    await vi.waitFor(() => expect(slot('select-value')!.textContent).toBe('Banana'))
    expect(trigger.hasAttribute('data-placeholder')).toBe(false)
  })

  it('marks the selected item and renders its indicator', async () => {
    await render(() =>
      h(Select, { items, defaultValue: 'banana', defaultOpen: true }, () => [
        h(SelectTrigger, null, () => h(SelectValue)),
        h(SelectContent, null, () =>
          items.map((item) =>
            h(SelectItem, { key: item.value, value: item.value }, () => item.label),
          ),
        ),
      ]),
    )
    await vi.waitFor(() => expect(selectItems()).toHaveLength(3))
    const banana = selectItems()[1]
    expect(banana.hasAttribute('data-selected')).toBe(true)
    const text = banana.firstElementChild!
    expect(text.getAttribute('class')).toBe(styles.selectItemTextClassName)
    const indicator = banana.lastElementChild!
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('class')).toBe(styles.selectItemIndicatorClassName)
    expect(indicator.querySelector('svg')!.getAttribute('class')).toBe(styles.selectIconClassName)
  })

  it("passes SelectValue's slot to the Base UI value, which calls it with the value", async () => {
    await render(() =>
      h(Select, { items, defaultValue: 'apple' }, () =>
        h(SelectTrigger, null, () =>
          h(SelectValue, null, { default: (value: string) => `Fruit: ${value}` }),
        ),
      ),
    )
    expect(slot('select-value')!.textContent).toBe('Fruit: apple')
  })

  it("follows v-model:value, the Base UI select's model", async () => {
    const value = shallowRef<string | null>('apple')
    await render(() =>
      h(
        Select,
        {
          items,
          value: value.value,
          'onUpdate:value': (next: string | null) => {
            value.value = next
          },
        },
        () => [
          h(SelectTrigger, null, () => h(SelectValue)),
          h(SelectContent, null, () =>
            items.map((item) =>
              h(SelectItem, { key: item.value, value: item.value }, () => item.label),
            ),
          ),
        ],
      ),
    )
    expect(slot('select-value')!.textContent).toBe('Apple')
    value.value = 'banana'
    await nextTick()
    expect(slot('select-value')!.textContent).toBe('Banana')
    slot('select-trigger')!.click()
    await vi.waitFor(() => expect(selectItems()).toHaveLength(3))
    selectItems()[0].click()
    await vi.waitFor(() => expect(value.value).toBe('apple'))
  })
})
