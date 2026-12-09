import { h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/form.ts'
import { labelClassName } from '../../styles/label.ts'
import { cn } from '../../styles/utils.ts'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../../vue/form'
import { Input } from '../../vue/input'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inField = (child: VNode) => h(FormField, { name: 'username' }, () => child)

function example(props: { errors?: Record<string, string> } = {}) {
  return h(Form, { errors: props.errors }, () => [
    h(
      FormField,
      {
        name: 'username',
        validate: (value: unknown) => (value ? null : 'Enter a username.'),
        render: h(FormItem),
      },
      () => [
        h(FormLabel, null, () => 'Username'),
        h(Input),
        h(FormDescription, null, () => 'Your public display name.'),
        h(FormMessage),
      ],
    ),
    h('button', { type: 'submit' }, 'Submit'),
  ])
}

async function settle() {
  await nextTick()
  await nextTick()
}

async function submit() {
  document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
  await settle()
}

async function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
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
    await render(() => example())
    expect(slot('form-item')).toBe(null)
    const item = slot('form-field')!
    expect(item.getAttribute('class')).toBe(styles.formItemClassName)
    const input = item.querySelector('input')!
    expect(slot('form-label')!.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-describedby')).toBe(slot('form-description')!.id)
  })

  it('renders FormControl as the field control, an input by default', async () => {
    await render(() => inField(h(FormControl)))
    const control = slot('form-control')!
    expect(control.tagName.toLowerCase()).toBe('input')
    expect(control.getAttribute('name')).toBe('username')
  })

  it('shows the validation message on submit with an invalid field, and clears it once valid', async () => {
    await render(() => example())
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
    await render(() => example({ errors: { username: 'That username is taken.' } }))
    const input = document.querySelector('input')!
    expect(slot('form-message')!.textContent).toBe('That username is taken.')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    await type(input, 'ada')
    expect(slot('form-message')).toBe(null)
  })
})
