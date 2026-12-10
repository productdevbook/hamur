import { h, nextTick, shallowRef } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '../../vue/number-field'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inField = (child: VNode) => h(NumberField, null, () => child)

function example(props: Record<string, unknown> = {}) {
  return h(NumberField, { defaultValue: 5, ...props }, () => [
    h(NumberFieldScrubArea, null, () => h('label', null, 'Amount')),
    h(NumberFieldGroup, null, () => [
      h(NumberFieldDecrement),
      h(NumberFieldInput, { 'aria-label': 'Amount' }),
      h(NumberFieldIncrement),
    ]),
  ])
}

describe('NumberField', () => {
  itRendersParts([
    {
      name: 'NumberField',
      Component: NumberField,
      slot: 'number-field',
      tag: 'div',
      className: styles.numberFieldClassName,
    },
    {
      name: 'NumberFieldGroup',
      Component: NumberFieldGroup,
      wrap: inField,
      slot: 'number-field-group',
      tag: 'div',
      className: styles.numberFieldGroupClassName,
    },
    {
      name: 'NumberFieldInput',
      Component: NumberFieldInput,
      wrap: inField,
      slot: 'number-field-input',
      tag: 'input',
      className: styles.numberFieldInputClassName,
    },
    {
      name: 'NumberFieldDecrement',
      Component: NumberFieldDecrement,
      wrap: inField,
      slot: 'number-field-decrement',
      tag: 'button',
      className: cn(styles.numberFieldButtonClassName, styles.numberFieldDecrementClassName),
    },
    {
      name: 'NumberFieldIncrement',
      Component: NumberFieldIncrement,
      wrap: inField,
      slot: 'number-field-increment',
      tag: 'button',
      className: cn(styles.numberFieldButtonClassName, styles.numberFieldIncrementClassName),
    },
    {
      name: 'NumberFieldScrubArea',
      Component: NumberFieldScrubArea,
      wrap: inField,
      slot: 'number-field-scrub-area',
      tag: 'span',
      className: styles.numberFieldScrubAreaClassName,
    },
  ])

  it('steps the Base UI value with the increment and decrement buttons', async () => {
    await render(() => example())
    const input = slot('number-field-input') as HTMLInputElement
    expect(input.value).toBe('5')
    slot('number-field-increment')!.click()
    await nextTick()
    expect(input.value).toBe('6')
    slot('number-field-decrement')!.click()
    await nextTick()
    slot('number-field-decrement')!.click()
    await nextTick()
    expect(input.value).toBe('4')
  })

  it('renders a hidden lucide icon in each stepper unless given a slot', async () => {
    await render(() =>
      h(NumberField, null, () => [
        h(NumberFieldDecrement),
        h(NumberFieldIncrement, null, () => 'More'),
      ]),
    )
    const icon = slot('number-field-decrement')!.querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(slot('number-field-increment')!.textContent).toBe('More')
    expect(slot('number-field-increment')!.querySelector('svg')).toBe(null)
  })

  it('sets data-disabled on the group when disabled', async () => {
    await render(() => example({ disabled: true }))
    expect(slot('number-field-group')!.hasAttribute('data-disabled')).toBe(true)
    expect(styles.numberFieldGroupClassName).toContain('data-disabled:opacity-50')
  })

  it("follows v-model:value, the Base UI number field's model", async () => {
    const value = shallowRef<number | null>(1)
    await render(() =>
      h(
        NumberField,
        {
          value: value.value,
          'onUpdate:value': (next: number | null) => {
            value.value = next
          },
        },
        () => h(NumberFieldGroup, null, () => [h(NumberFieldInput), h(NumberFieldIncrement)]),
      ),
    )
    slot('number-field-increment')!.click()
    await nextTick()
    expect(value.value).toBe(2)
    expect((slot('number-field-input') as HTMLInputElement).value).toBe('2')
  })
})
