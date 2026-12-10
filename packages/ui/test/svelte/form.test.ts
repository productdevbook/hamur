import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/form.ts'
import { labelClassName } from '../../styles/label.ts'
import { cn } from '../../styles/utils.ts'
import {
  Form,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../../svelte/form'
import FormFixture from './fixtures/FormFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

const inField = { Component: FormField, props: { name: 'username' } }

function submit() {
  return interact(() => document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click())
}

function type(input: HTMLInputElement, value: string) {
  return interact(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Form', () => {
  itRendersParts([
    { name: 'Form', Component: Form, slot: 'form', tag: 'form', className: '' },
    {
      name: 'FormItem',
      Component: FormItem,
      slot: 'form-item',
      tag: 'div',
      className: styles.formItemClassName,
    },
    {
      name: 'FormLabel',
      Component: FormLabel,
      wrap: inField,
      slot: 'form-label',
      tag: 'label',
      className: cn(labelClassName, styles.formLabelClassName),
    },
    {
      name: 'FormDescription',
      Component: FormDescription,
      wrap: inField,
      slot: 'form-description',
      tag: 'p',
      className: styles.formDescriptionClassName,
    },
    {
      name: 'FormMessage',
      Component: FormMessage,
      props: { match: true },
      wrap: inField,
      slot: 'form-message',
      tag: 'div',
      className: styles.formMessageClassName,
    },
  ])

  it('makes FormField the FormItem it renders, with the field wired to the control', async () => {
    await mount(FormFixture)
    expect(slot('form-item')).toBe(null)
    const item = slot('form-field')!
    expect(item.getAttribute('class')).toBe(styles.formItemClassName)
    const input = item.querySelector('input')!
    expect(slot('form-label')!.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-describedby')).toBe(slot('form-description')!.id)
  })

  it('renders FormControl as the field control, an input by default', async () => {
    await mount(FormFixture, { example: 'control' })
    const control = slot('form-control')!
    expect(control.tagName.toLowerCase()).toBe('input')
    expect(control.getAttribute('name')).toBe('username')
  })

  it('shows the validation message on submit with an invalid field, and clears it once valid', async () => {
    await mount(FormFixture)
    const input = document.querySelector('input')!
    expect(slot('form-message')).toBe(null)
    await submit()
    const message = slot('form-message')!
    expect(message.textContent).toBe('Enter a username.')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(slot('form-label')!.hasAttribute('data-invalid')).toBe(true)
    expect(document.activeElement).toBe(input)
    await type(input, 'ada')
    await submit()
    expect(slot('form-message')).toBe(null)
    expect(slot('form-label')!.hasAttribute('data-invalid')).toBe(false)
  })

  it("shows the server's error for the field's name until the value changes", async () => {
    await mount(FormFixture, { errors: { username: 'That username is taken.' } })
    const input = document.querySelector('input')!
    expect(slot('form-message')!.textContent).toBe('That username is taken.')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    await type(input, 'ada')
    expect(slot('form-message')).toBe(null)
  })
})
