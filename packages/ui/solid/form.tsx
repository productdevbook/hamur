import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Field as FieldPrimitive } from '@hamur/ui-solid/field'
import type {
  FieldControlProps,
  FieldDescriptionProps,
  FieldErrorProps,
  FieldLabelProps,
  FieldRootProps,
} from '@hamur/ui-solid/field'
import { Form as FormPrimitive } from '@hamur/ui-solid/form'
import type { FormProps } from '@hamur/ui-solid/form'
import {
  formDescriptionClassName,
  formItemClassName,
  formLabelClassName,
  formMessageClassName,
} from '../styles/form.ts'
import { cn } from '../styles/utils.ts'
import { Label } from './label.tsx'

// shadcn's form wraps a form library; here the parts are Base UI's Form and Field, so there is
// none. Validation (`validate`, the constraint attributes) and the server's errors
// (`Form`'s `errors`, by field name) both reach `FormMessage` through the field (10 · As built,
// BN-324).

// Base UI's form: a `<form>` with `errors`, `onFormSubmit` and `validationMode`.
function Form<FormValues extends Record<string, any> = Record<string, any>>(
  props: FormProps<FormValues>,
) {
  return <FormPrimitive<FormValues> data-slot="form" {...props} />
}

// Base UI's field root: takes the field's `name`, `validate` and `validationMode`. shadcn's
// `render={({ field }) => <FormItem>…</FormItem>}` is `render={(props) => <FormItem {...props} />}`
// here, so the item is the field's element.
function FormField(props: FieldRootProps) {
  return <FieldPrimitive.Root data-slot="form-field" {...props} />
}

function FormItem(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="form-item" class={cn(formItemClassName, props.class)} {...rest} />
}

// The Label item renders the Base UI field label, as in the field item.
function FormLabel(props: FieldLabelProps) {
  const rest = omit(props, 'class')
  return (
    <FieldPrimitive.Label
      render={(labelProps) => <Label {...labelProps} />}
      data-slot="form-label"
      class={cn(formLabelClassName, props.class)}
      {...rest}
    />
  )
}

// Base UI's field control (an `<input>`, or the element `render` gives). The Input, Textarea,
// Select, Checkbox and other items are field controls already and need no FormControl.
function FormControl(props: FieldControlProps) {
  return <FieldPrimitive.Control data-slot="form-control" {...props} />
}

function FormDescription(props: FieldDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <FieldPrimitive.Description
      data-slot="form-description"
      class={cn(formDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

// Base UI's field error: the validation message or the server's error for the field's name, shown
// while the field is invalid.
function FormMessage(props: FieldErrorProps) {
  const rest = omit(props, 'class')
  return (
    <FieldPrimitive.Error
      data-slot="form-message"
      class={cn(formMessageClassName, props.class)}
      {...rest}
    />
  )
}

export { Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField }
