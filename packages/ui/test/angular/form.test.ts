import { afterEach, describe, expect, it } from 'vitest'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../../angular/form/form.ts'
import { Input } from '../../angular/input/input.ts'
import * as styles from '../../styles/form.ts'
import { labelClassName } from '../../styles/label.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { host, itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
  Input,
]
const inField = (child: string) => `<div uiFormField name="username">${child}</div>`

const validate = (value: unknown) => (value ? null : 'Enter a username.')

/** React's `Example`: a username checked on submit, with the server's `errors`. */
function example(errors?: Record<string, string>) {
  const Host = host(
    parts,
    `<form uiForm [errors]="errors">
      <div uiFormField uiFormItem name="username" [validate]="validate">
        <label uiFormLabel>Username</label>
        <input uiInput />
        <p uiFormDescription>Your public display name.</p>
        <div uiFormMessage></div>
      </div>
      <button type="submit">Submit</button>
    </form>`,
  )
  Object.assign(Host.prototype, { errors, validate })
  return render(Host)
}

async function submit() {
  document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
  await flush()
}

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

describe('Form', () => {
  itRendersParts([
    {
      name: 'Form',
      imports: [Form],
      template: `<form uiForm class="mt-7"></form>`,
      slot: 'form',
      tag: 'form',
      className: '',
    },
    {
      name: 'FormItem',
      imports: [FormItem],
      template: `<div uiFormItem class="mt-7"></div>`,
      slot: 'form-item',
      tag: 'div',
      className: styles.formItemClassName,
    },
    {
      name: 'FormLabel',
      imports: [FormField, FormLabel],
      template: inField(`<label uiFormLabel class="mt-7"></label>`),
      slot: 'form-label',
      tag: 'label',
      className: cn(labelClassName, styles.formLabelClassName),
    },
    {
      name: 'FormDescription',
      imports: [FormField, FormDescription],
      template: inField(`<p uiFormDescription class="mt-7"></p>`),
      slot: 'form-description',
      tag: 'p',
      className: styles.formDescriptionClassName,
    },
    {
      name: 'FormMessage',
      imports: [FormField, FormMessage],
      template: inField(`<div uiFormMessage [match]="true" class="mt-7"></div>`),
      slot: 'form-message',
      tag: 'div',
      className: styles.formMessageClassName,
    },
  ])

  it('makes FormField the FormItem on its element, with the field wired to the control', async () => {
    await example()
    expect(slot('form-item')).toBe(null)
    const item = slot('form-field')!
    expect(classes(item)).toEqual(classesOf(styles.formItemClassName))
    const input = item.querySelector('input')!
    expect(slot('form-label')!.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-describedby')).toBe(slot('form-description')!.id)
  })

  it('renders FormControl as the field control on the input it is written on', async () => {
    await renderTemplate([FormField, FormControl], inField(`<input uiFormControl />`))
    const control = slot('form-control')!
    expect(control.tagName.toLowerCase()).toBe('input')
    expect(control.getAttribute('name')).toBe('username')
  })

  it('shows the validation message on submit with an invalid field, and clears it once valid', async () => {
    await example()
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
    await example({ username: 'That username is taken.' })
    const input = document.querySelector('input')!
    expect(slot('form-message')!.textContent).toBe('That username is taken.')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    await type(input, 'ada')
    expect(slot('form-message')).toBe(null)
  })
})
