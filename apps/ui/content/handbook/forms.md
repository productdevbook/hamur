## A field

[Field](/docs/field) connects a control with its label, its description and its error, so no `id` is written by hand. [Form](/docs/form) collects the fields, stops a submit while one is invalid and moves focus to the first of them.

:::react
```tsx SignUp.tsx
import { useState } from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'

const reserved = (value: unknown) => (value === 'admin' ? 'This name is reserved.' : null)

export function SignUp() {
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function signUp(values: Record<string, unknown>) {
    const response = await fetch('/api/sign-up', { method: 'POST', body: JSON.stringify(values) })
    setErrors(response.ok ? {} : (await response.json()).errors)
  }

  return (
    <Form errors={errors} onFormSubmit={signUp}>
      <Field.Root name="username" validate={reserved}>
        <Field.Label>Username</Field.Label>
        <Field.Control required minLength={3} />
        <Field.Description>Three characters or more.</Field.Description>
        <Field.Error />
      </Field.Root>
      <button type="submit">Sign up</button>
    </Form>
  )
}
```
:::

:::vue
```vue SignUp.vue
<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'

const reserved = (value: unknown) => (value === 'admin' ? 'This name is reserved.' : null)
const errors = ref<Record<string, string>>({})

async function signUp(values: Record<string, unknown>) {
  const response = await fetch('/api/sign-up', { method: 'POST', body: JSON.stringify(values) })
  errors.value = response.ok ? {} : (await response.json()).errors
}
</script>

<template>
  <Form :errors="errors" @form-submit="signUp">
    <Field.Root name="username" :validate="reserved">
      <Field.Label>Username</Field.Label>
      <Field.Control required minlength="3" />
      <Field.Description>Three characters or more.</Field.Description>
      <Field.Error />
    </Field.Root>
    <button type="submit">Sign up</button>
  </Form>
</template>
```
:::

:::svelte
```svelte SignUp.svelte
<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'

  const reserved = (value: unknown) => (value === 'admin' ? 'This name is reserved.' : null)
  let errors = $state<Record<string, string>>({})

  async function signUp(values: Record<string, unknown>) {
    const response = await fetch('/api/sign-up', { method: 'POST', body: JSON.stringify(values) })
    errors = response.ok ? {} : (await response.json()).errors
  }
</script>

<Form {errors} onFormSubmit={signUp}>
  <Field.Root name="username" validate={reserved}>
    <Field.Label>Username</Field.Label>
    <Field.Control required minlength={3} />
    <Field.Description>Three characters or more.</Field.Description>
    <Field.Error />
  </Field.Root>
  <button type="submit">Sign up</button>
</Form>
```
:::

:::angular
```ts sign-up.ts
import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'app-sign-up',
  imports: [Field, Form],
  template: `
    <form hamurForm [errors]="errors()" (formSubmit)="signUp($event.values)">
      <div hamurFieldRoot name="username" [validate]="reserved">
        <label hamurFieldLabel>Username</label>
        <input hamurFieldControl required minlength="3" />
        <p hamurFieldDescription>Three characters or more.</p>
        <div hamurFieldError></div>
      </div>
      <button type="submit">Sign up</button>
    </form>
  `,
})
export class SignUp {
  errors = signal<Record<string, string>>({})
  reserved = (value: unknown) => (value === 'admin' ? 'This name is reserved.' : null)

  async signUp(values: Record<string, unknown>) {
    const response = await fetch('/api/sign-up', { method: 'POST', body: JSON.stringify(values) })
    this.errors.set(response.ok ? {} : (await response.json()).errors)
  }
}
```
:::

:::solid
```tsx SignUp.tsx
import { createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'

const reserved = (value: unknown) => (value === 'admin' ? 'This name is reserved.' : null)

export function SignUp() {
  const [errors, setErrors] = createSignal<Record<string, string>>({})

  async function signUp(values: Record<string, unknown>) {
    const response = await fetch('/api/sign-up', { method: 'POST', body: JSON.stringify(values) })
    const next: Record<string, string> = response.ok ? {} : (await response.json()).errors
    setErrors(() => next)
  }

  return (
    <Form errors={errors()} onFormSubmit={signUp}>
      <Field.Root name="username" validate={reserved}>
        <Field.Label>Username</Field.Label>
        <Field.Control required minlength={3} />
        <Field.Description>Three characters or more.</Field.Description>
        <Field.Error />
      </Field.Root>
      <button type="submit">Sign up</button>
    </Form>
  )
}
```
:::

:::web
```html sign-up.html
<hamur-form id="sign-up">
  <form>
    <hamur-field id="username" name="username">
      <hamur-field-label><label>Username</label></hamur-field-label>
      <hamur-input><input required minlength="3" /></hamur-input>
      <hamur-field-description>Three characters or more.</hamur-field-description>
      <hamur-field-error></hamur-field-error>
    </hamur-field>
    <button type="submit">Sign up</button>
  </form>
</hamur-form>

<script type="module">
  import '@hamur/ui-web/field'
  import '@hamur/ui-web/form'
  import '@hamur/ui-web/input'

  const form = document.querySelector('#sign-up')
  document.querySelector('#username').validate = (value) =>
    value === 'admin' ? 'This name is reserved.' : null
  form.onFormSubmit = async (values) => {
    const response = await fetch('/api/sign-up', { method: 'POST', body: JSON.stringify(values) })
    form.errors = response.ok ? {} : (await response.json()).errors
  }
</script>
```
:::

The submit gets every field's value by its `name`. The sections below go through the rest of this example.

## Any control

A field takes any of the controls: [Select](/docs/select), [Combobox](/docs/combobox), [Checkbox](/docs/checkbox), [Switch](/docs/switch), [Slider](/docs/slider), [Number Field](/docs/number-field), [Date Picker](/docs/date-picker) and the others. The label, the error and the name work the same, and each value is also in the `FormData` of a native submit.

## Validation

The browser's constraints come first: `required`, `minlength`, `pattern`, `type="email"`, `min` and `max`. Then `validate`, with the value and the values of the whole form. It returns the message, or several, or nothing when the value is fine, and it can be async.

`validationMode`, on the form or on one field, says when a field is checked:

| Mode | Checks |
| --- | --- |
| `onSubmit` | on submit, then on every change after it. The default |
| `onBlur` | when focus leaves the field |
| `onChange` | on every change; `validationDebounceTime` waits for a pause in the typing |

## Messages

An empty Error shows the message itself: the browser's, in the reader's language, or the one `validate` returned. To write your own for one constraint, name it in `match`.

:::react solid svelte
```tsx
<Field.Error match="valueMissing">Choose a username.</Field.Error>
<Field.Error match="tooShort">That is too short.</Field.Error>
<Field.Error match="customError" />
```
:::

:::vue
```vue
<Field.Error match="valueMissing">Choose a username.</Field.Error>
<Field.Error match="tooShort">That is too short.</Field.Error>
<Field.Error match="customError" />
```
:::

:::angular
```html
<div hamurFieldError match="valueMissing">Choose a username.</div>
<div hamurFieldError match="tooShort">That is too short.</div>
<div hamurFieldError match="customError"></div>
```
:::

:::web
`match` is a property here.

```js
document.querySelector('#username-missing').match = 'valueMissing'
document.querySelector('#username-short').match = 'tooShort'
```
:::

The names are those of the browser's [ValidityState](https://developer.mozilla.org/en-US/docs/Web/API/ValidityState).

## Errors from the server

`errors` takes an object whose keys are the names of the fields: `{ username: 'This name is taken.' }`. Each field shows its own in the same Error, focus goes to the first one, and the message goes away when the reader changes the value. An array of messages works too, so the flattened errors of a schema library fit as they are.

The server has to check everything again: a constraint in the page is a help to the reader, not a guard.

## Controls that save on their own

A switch in a settings page saves at once, without a form. Give it an async action: the new value shows while it saves, `data-pending` is on the control, and the last saved value comes back when the action fails. The pages of [Switch](/docs/switch), [Select](/docs/select) and [Slider](/docs/slider) have the code.
