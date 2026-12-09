import { h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/field.ts'
import { labelClassName } from '../../styles/label.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from '../../vue/field'
import { Input } from '../../vue/input'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inField = (child: VNode) => h(Field, null, () => child)

describe('Field', () => {
  itRendersParts([
    {
      name: 'FieldSet',
      Component: FieldSet,
      slot: 'field-set',
      tag: 'fieldset',
      className: styles.fieldSetClassName,
    },
    {
      name: 'FieldLegend',
      Component: FieldLegend,
      wrap: (child) => h(FieldSet, null, () => child),
      slot: 'field-legend',
      tag: 'div',
      className: styles.fieldLegendClassName,
    },
    {
      name: 'FieldGroup',
      Component: FieldGroup,
      slot: 'field-group',
      tag: 'div',
      className: styles.fieldGroupClassName,
    },
    {
      name: 'Field',
      Component: Field,
      slot: 'field',
      tag: 'div',
      className: cn(styles.fieldVariants()),
    },
    {
      name: 'FieldContent',
      Component: FieldContent,
      slot: 'field-content',
      tag: 'div',
      className: styles.fieldContentClassName,
    },
    {
      name: 'FieldLabel',
      Component: FieldLabel,
      wrap: inField,
      slot: 'field-label',
      tag: 'label',
      className: cn(labelClassName, styles.fieldLabelClassName),
    },
    {
      name: 'FieldTitle',
      Component: FieldTitle,
      slot: 'field-label',
      tag: 'div',
      className: styles.fieldTitleClassName,
    },
    {
      name: 'FieldDescription',
      Component: FieldDescription,
      wrap: inField,
      slot: 'field-description',
      tag: 'p',
      className: styles.fieldDescriptionClassName,
    },
    {
      name: 'FieldSeparator',
      Component: FieldSeparator,
      slot: 'field-separator',
      tag: 'div',
      className: styles.fieldSeparatorClassName,
    },
    {
      name: 'FieldError',
      Component: FieldError,
      props: { match: true },
      wrap: inField,
      slot: 'field-error',
      tag: 'div',
      className: styles.fieldErrorClassName,
    },
  ])

  it.each([
    { orientation: undefined, expected: 'vertical' as const },
    { orientation: 'horizontal' as const, expected: 'horizontal' as const },
    { orientation: 'responsive' as const, expected: 'responsive' as const },
  ])(
    'orientation=$orientation sets data-orientation and the $expected classes',
    async ({ orientation, expected }) => {
      await render(() => h(Field, { orientation }))
      const field = slot('field')!
      expect(field.getAttribute('role')).toBe('group')
      expect(field.getAttribute('data-orientation')).toBe(expected)
      expect(field.className).toBe(cn(styles.fieldVariants({ orientation: expected })))
    },
  )

  it('wires the label and description to the control through the Base UI field', async () => {
    await render(() =>
      h(Field, null, () => [
        h(FieldLabel, null, () => 'Email'),
        h(Input),
        h(FieldDescription, null, () => 'We never share it.'),
      ]),
    )
    await nextTick()
    const input = slot('input')!
    const label = slot('field-label')!
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.id).not.toBe('')
    expect(input.getAttribute('aria-describedby')).toBe(slot('field-description')!.id)
  })

  it('FieldDescription outside a Field is a plain p, as in a FieldSet with no Field', async () => {
    await render(() =>
      h(FieldSet, null, () => [
        h(FieldLegend, null, () => 'Plan'),
        h(FieldDescription, null, () => 'Pick one.'),
      ]),
    )
    await nextTick()
    const description = slot('field-description')!
    expect(description.tagName).toBe('P')
    expect(description.className).toBe(styles.fieldDescriptionClassName)
    expect(description.textContent).toBe('Pick one.')
  })

  it('sets data-invalid on an invalid field and aria-invalid on its control', async () => {
    await render(() => [
      h(Field, null, () => h(Input)),
      h(Field, { invalid: true }, () => h(Input)),
    ])
    const [valid, invalid] = document.querySelectorAll<HTMLElement>('[data-slot="field"]')
    expect(valid.hasAttribute('data-invalid')).toBe(false)
    expect(valid.querySelector('input')!.hasAttribute('aria-invalid')).toBe(false)
    expect(invalid.hasAttribute('data-invalid')).toBe(true)
    expect(invalid.querySelector('input')!.getAttribute('aria-invalid')).toBe('true')
    // The red text keys on Base UI's valueless attribute.
    expect(cn(styles.fieldVariants())).toContain('data-invalid:text-destructive')
  })

  it("FieldError is Base UI's error: hidden while the control is valid, shown when matched", async () => {
    await render(() => [
      h(Field, null, () => [h(Input), h(FieldError, null, () => 'Hidden')]),
      h(Field, null, () => [h(Input), h(FieldError, { match: true }, () => 'Required')]),
    ])
    const errors = document.querySelectorAll<HTMLElement>('[data-slot="field-error"]')
    expect(errors).toHaveLength(1)
    expect(errors[0].getAttribute('role')).toBe('alert')
    expect(errors[0].textContent).toBe('Required')
  })

  it("FieldError without a slot shows the field's validation message", async () => {
    await render(() =>
      h(Field, { validate: () => 'Too short', validationMode: 'onBlur' }, () => [
        h(Input),
        h(FieldError),
      ]),
    )
    const input = slot('input') as HTMLInputElement
    expect(slot('field-error')).toBe(null)
    input.focus()
    input.blur()
    await vi.waitFor(() => expect(slot('field-error')).not.toBe(null))
    expect(slot('field-error')!.textContent).toBe('Too short')
  })

  it('sets data-disabled on a disabled field and its label', async () => {
    await render(() =>
      h(Field, { disabled: true }, () => [h(FieldLabel, null, () => 'Email'), h(Input)]),
    )
    expect(slot('field')!.hasAttribute('data-disabled')).toBe(true)
    expect(slot('field-label')!.hasAttribute('data-disabled')).toBe(true)
    expect(styles.fieldLabelClassName).toContain('group-data-disabled/field:opacity-50')
  })

  it('FieldSeparator draws a Separator and shows its slot in a content span', async () => {
    await render(() => h(FieldSeparator, null, () => 'Or'))
    const separator = slot('field-separator')!
    expect(separator.getAttribute('data-content')).toBe('true')
    const line = separator.querySelector<HTMLElement>('[data-slot="separator"]')!
    expect(line.getAttribute('role')).toBe('separator')
    expect(line.getAttribute('class')).toBe(
      cn(separatorClassName, styles.fieldSeparatorLineClassName),
    )
    const content = slot('field-separator-content')!
    expect(content.textContent).toBe('Or')
    expect(content.getAttribute('class')).toBe(styles.fieldSeparatorContentClassName)
  })

  it('FieldSeparator without a slot has no content span', async () => {
    await render(() => h(FieldSeparator))
    expect(slot('field-separator')!.getAttribute('data-content')).toBe('false')
    expect(slot('field-separator-content')).toBe(null)
  })

  it('FieldLegend sets data-variant, which its classes key on', async () => {
    await render(() => h(FieldSet, null, () => h(FieldLegend, { variant: 'label' }, () => 'Plan')))
    await nextTick()
    const legend = slot('field-legend')!
    expect(legend.getAttribute('data-variant')).toBe('label')
    expect(slot('field-set')!.getAttribute('aria-labelledby')).toBe(legend.id)
  })
})
