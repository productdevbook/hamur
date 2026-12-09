import { afterEach, describe, expect, it } from 'vitest'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '../../angular/number-field/number-field.ts'
import * as styles from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
]

const example = (attributes = '') => `
  <div uiNumberField [defaultValue]="5" ${attributes}>
    <span uiNumberFieldScrubArea><label>Amount</label></span>
    <div uiNumberFieldGroup>
      <button uiNumberFieldDecrement></button>
      <input uiNumberFieldInput aria-label="Amount" />
      <button uiNumberFieldIncrement></button>
    </div>
  </div>
`

const inField = (part: string) => `<div uiNumberField>${part}</div>`

describe('NumberField', () => {
  itRendersParts([
    {
      name: 'NumberField',
      imports: parts,
      template: `<div uiNumberField class="mt-7"></div>`,
      slot: 'number-field',
      tag: 'div',
      className: styles.numberFieldClassName,
    },
    {
      name: 'NumberFieldGroup',
      imports: parts,
      template: inField(`<div uiNumberFieldGroup class="mt-7"></div>`),
      slot: 'number-field-group',
      tag: 'div',
      className: styles.numberFieldGroupClassName,
    },
    {
      name: 'NumberFieldInput',
      imports: parts,
      template: inField(`<input uiNumberFieldInput class="mt-7" />`),
      slot: 'number-field-input',
      tag: 'input',
      className: styles.numberFieldInputClassName,
    },
    {
      name: 'NumberFieldDecrement',
      imports: parts,
      template: inField(`<button uiNumberFieldDecrement class="mt-7"></button>`),
      slot: 'number-field-decrement',
      tag: 'button',
      className: cn(styles.numberFieldButtonClassName, styles.numberFieldDecrementClassName),
    },
    {
      name: 'NumberFieldIncrement',
      imports: parts,
      template: inField(`<button uiNumberFieldIncrement class="mt-7"></button>`),
      slot: 'number-field-increment',
      tag: 'button',
      className: cn(styles.numberFieldButtonClassName, styles.numberFieldIncrementClassName),
    },
    {
      name: 'NumberFieldScrubArea',
      imports: parts,
      template: inField(`<span uiNumberFieldScrubArea class="mt-7"></span>`),
      slot: 'number-field-scrub-area',
      tag: 'span',
      className: styles.numberFieldScrubAreaClassName,
    },
  ])

  it('steps the Base UI value with the increment and decrement buttons', async () => {
    await renderTemplate(parts, example())
    const input = slot('number-field-input') as HTMLInputElement
    expect(input.value).toBe('5')
    slot('number-field-increment')!.click()
    await flush()
    expect(input.value).toBe('6')
    slot('number-field-decrement')!.click()
    await flush()
    slot('number-field-decrement')!.click()
    await flush()
    expect(input.value).toBe('4')
  })

  it('renders a hidden lucide icon in each stepper unless given content', async () => {
    await renderTemplate(
      parts,
      `<div uiNumberField>
        <button uiNumberFieldDecrement></button>
        <button uiNumberFieldIncrement>More</button>
      </div>`,
    )
    const icon = slot('number-field-decrement')!.querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(slot('number-field-increment')!.textContent!.trim()).toBe('More')
    expect(slot('number-field-increment')!.querySelector('svg')).toBe(null)
  })

  it('sets data-disabled on the group when disabled', async () => {
    await renderTemplate(parts, example('disabled'))
    expect(slot('number-field-group')!.hasAttribute('data-disabled')).toBe(true)
    expect(styles.numberFieldGroupClassName).toContain('data-disabled:opacity-50')
  })
})
