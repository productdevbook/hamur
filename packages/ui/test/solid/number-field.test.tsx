import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '../../solid/number-field.tsx'
import * as styles from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const inField = (child: () => JSX.Element) => <NumberField>{child()}</NumberField>

function Example(props: { disabled?: boolean }) {
  return (
    <NumberField defaultValue={5} disabled={props.disabled}>
      <NumberFieldScrubArea>
        <label>Amount</label>
      </NumberFieldScrubArea>
      <NumberFieldGroup>
        <NumberFieldDecrement />
        <NumberFieldInput aria-label="Amount" />
        <NumberFieldIncrement />
      </NumberFieldGroup>
    </NumberField>
  )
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
    await render(() => <Example />)
    const input = slot('number-field-input') as HTMLInputElement
    expect(input.value).toBe('5')
    await interact(() => slot('number-field-increment')!.click())
    expect(input.value).toBe('6')
    await interact(() => slot('number-field-decrement')!.click())
    await interact(() => slot('number-field-decrement')!.click())
    expect(input.value).toBe('4')
  })

  it('renders a hidden lucide icon in each stepper unless given children', async () => {
    await render(() => (
      <NumberField>
        <NumberFieldDecrement />
        <NumberFieldIncrement>More</NumberFieldIncrement>
      </NumberField>
    ))
    const icon = slot('number-field-decrement')!.querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(slot('number-field-increment')!.textContent).toBe('More')
    expect(slot('number-field-increment')!.querySelector('svg')).toBe(null)
  })

  it('sets data-disabled on the group when disabled', async () => {
    await render(() => <Example disabled />)
    expect(slot('number-field-group')!.hasAttribute('data-disabled')).toBe(true)
    expect(styles.numberFieldGroupClassName).toContain('data-disabled:opacity-50')
  })
})
