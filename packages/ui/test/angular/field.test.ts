import { afterEach, describe, expect, it } from 'vitest'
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
} from '../../angular/field/field.ts'
import { Checkbox } from '../../angular/checkbox/checkbox.ts'
import { Input } from '../../angular/input/input.ts'
import * as styles from '../../styles/field.ts'
import { labelClassName } from '../../styles/label.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Field', () => {
  itRendersParts([
    {
      name: 'FieldSet',
      imports: [FieldSet],
      template: `<fieldset uiFieldSet class="mt-7"></fieldset>`,
      slot: 'field-set',
      tag: 'fieldset',
      className: styles.fieldSetClassName,
    },
    {
      name: 'FieldLegend',
      imports: [FieldSet, FieldLegend],
      template: `<fieldset uiFieldSet><div uiFieldLegend class="mt-7"></div></fieldset>`,
      slot: 'field-legend',
      tag: 'div',
      className: styles.fieldLegendClassName,
    },
    {
      name: 'FieldGroup',
      imports: [FieldGroup],
      template: `<div uiFieldGroup class="mt-7"></div>`,
      slot: 'field-group',
      tag: 'div',
      className: styles.fieldGroupClassName,
    },
    {
      name: 'Field',
      imports: [Field],
      template: `<div uiField class="mt-7"></div>`,
      slot: 'field',
      tag: 'div',
      className: cn(styles.fieldVariants()),
    },
    {
      name: 'FieldContent',
      imports: [FieldContent],
      template: `<div uiFieldContent class="mt-7"></div>`,
      slot: 'field-content',
      tag: 'div',
      className: styles.fieldContentClassName,
    },
    {
      name: 'FieldLabel',
      imports: [Field, FieldLabel],
      template: `<div uiField><label uiFieldLabel class="mt-7"></label></div>`,
      slot: 'field-label',
      tag: 'label',
      className: cn(labelClassName, styles.fieldLabelClassName),
    },
    {
      name: 'FieldTitle',
      imports: [FieldTitle],
      template: `<div uiFieldTitle class="mt-7"></div>`,
      slot: 'field-label',
      tag: 'div',
      className: styles.fieldTitleClassName,
    },
    {
      name: 'FieldDescription',
      imports: [Field, FieldDescription],
      template: `<div uiField><p uiFieldDescription class="mt-7"></p></div>`,
      slot: 'field-description',
      tag: 'p',
      className: styles.fieldDescriptionClassName,
    },
    {
      name: 'FieldSeparator',
      imports: [FieldSeparator],
      template: `<div uiFieldSeparator class="mt-7"></div>`,
      slot: 'field-separator',
      tag: 'div',
      className: styles.fieldSeparatorClassName,
    },
    {
      name: 'FieldError',
      imports: [Field, FieldError],
      template: `<div uiField><div uiFieldError [match]="true" class="mt-7"></div></div>`,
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
      const attribute = orientation ? ` [orientation]="'${orientation}'"` : ''
      await renderTemplate([Field], `<div uiField${attribute}></div>`)
      const field = slot('field')!
      expect(field.getAttribute('role')).toBe('group')
      expect(field.getAttribute('data-orientation')).toBe(expected)
      expect(classes(field)).toEqual(classesOf(cn(styles.fieldVariants({ orientation: expected }))))
    },
  )

  it('wires the label and description to the control through the Base UI field', async () => {
    await renderTemplate(
      [Field, FieldLabel, FieldDescription, Input],
      `<div uiField>
        <label uiFieldLabel>Email</label>
        <input uiInput />
        <p uiFieldDescription>We never share it.</p>
      </div>`,
    )
    const input = slot('input')!
    const label = slot('field-label')!
    expect(input.id).not.toBe('')
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-describedby')).toBe(slot('field-description')!.id)
  })

  it('FieldDescription outside a Field is a plain p, as in a FieldSet with no Field', async () => {
    await renderTemplate(
      [FieldSet, FieldLegend, FieldDescription, Checkbox],
      `<fieldset uiFieldSet>
        <div uiFieldLegend>Plan</div>
        <p uiFieldDescription>Pick one.</p>
        <span uiCheckbox aria-label="Accept"></span>
      </fieldset>`,
    )
    // The description has a scope of its own there, so it describes no control outside a Field.
    expect(slot('checkbox')!.hasAttribute('aria-describedby')).toBe(false)
    const description = slot('field-description')!
    expect(description.tagName).toBe('P')
    expect(classes(description)).toEqual(classesOf(styles.fieldDescriptionClassName))
    expect(description.textContent).toBe('Pick one.')
  })

  it('sets data-invalid on an invalid field and aria-invalid on its control', async () => {
    await renderTemplate(
      [Field, Input],
      `<div uiField><input uiInput /></div>
      <div uiField [invalid]="true"><input uiInput /></div>`,
    )
    const [valid, invalid] = document.querySelectorAll<HTMLElement>('[data-slot="field"]')
    expect(valid.hasAttribute('data-invalid')).toBe(false)
    expect(valid.querySelector('input')!.hasAttribute('aria-invalid')).toBe(false)
    expect(invalid.hasAttribute('data-invalid')).toBe(true)
    expect(invalid.querySelector('input')!.getAttribute('aria-invalid')).toBe('true')
    // The red text keys on Base UI's valueless attribute.
    expect(cn(styles.fieldVariants())).toContain('data-invalid:text-destructive')
  })

  it("FieldError is Base UI's error: hidden while the control is valid, shown when matched", async () => {
    await renderTemplate(
      [Field, FieldError, Input],
      `<div uiField><input uiInput /><div uiFieldError>Hidden</div></div>
      <div uiField><input uiInput /><div uiFieldError [match]="true">Required</div></div>`,
    )
    const errors = document.querySelectorAll<HTMLElement>('[data-slot="field-error"]')
    expect(errors).toHaveLength(1)
    expect(errors[0].getAttribute('role')).toBe('alert')
    expect(errors[0].textContent).toBe('Required')
  })

  it('sets data-disabled on a disabled field and its label', async () => {
    await renderTemplate(
      [Field, FieldLabel, Input],
      `<div uiField disabled><label uiFieldLabel>Email</label><input uiInput /></div>`,
    )
    expect(slot('field')!.hasAttribute('data-disabled')).toBe(true)
    expect(slot('field-label')!.hasAttribute('data-disabled')).toBe(true)
    expect(styles.fieldLabelClassName).toContain('group-data-disabled/field:opacity-50')
  })

  it('FieldSeparator draws a Separator and shows its content in a content span', async () => {
    await renderTemplate([FieldSeparator], `<div uiFieldSeparator>Or</div>`)
    const separator = slot('field-separator')!
    expect(separator.getAttribute('data-content')).toBe('true')
    const line = separator.querySelector<HTMLElement>('[data-slot="separator"]')!
    expect(line.getAttribute('role')).toBe('separator')
    expect(classes(line)).toEqual(
      classesOf(cn(separatorClassName, styles.fieldSeparatorLineClassName)),
    )
    const content = slot('field-separator-content')!
    expect(content.style.display).toBe('')
    expect(content.textContent).toBe('Or')
    expect(classes(content)).toEqual(classesOf(styles.fieldSeparatorContentClassName))
  })

  it('FieldSeparator without content hides its content span', async () => {
    await renderTemplate([FieldSeparator], `<div uiFieldSeparator></div>`)
    expect(slot('field-separator')!.getAttribute('data-content')).toBe('false')
    // React leaves the span out; a component cannot, so it is hidden.
    expect(slot('field-separator-content')!.style.display).toBe('none')
  })

  it('FieldLegend sets data-variant, which its classes key on', async () => {
    await renderTemplate(
      [FieldSet, FieldLegend],
      `<fieldset uiFieldSet><div uiFieldLegend variant="label">Plan</div></fieldset>`,
    )
    const legend = slot('field-legend')!
    expect(legend.getAttribute('data-variant')).toBe('label')
    expect(slot('field-set')!.getAttribute('aria-labelledby')).toBe(legend.id)
  })
})
