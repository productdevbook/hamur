'use client'

import { Field as FieldPrimitive } from '@hamur/ui-react/field'
import { Form as FormPrimitive } from '@hamur/ui-react/form'
import type * as React from 'react'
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
function Form<FormValues extends Record<string, any> = Record<string, any>>({
  className,
  ...props
}: FormPrimitive.Props<FormValues>) {
  return <FormPrimitive data-slot="form" className={className} {...props} />
}

// Base UI's field root: takes the field's `name`, `validate` and `validationMode`. shadcn's
// `render={({ field }) => <FormItem>…</FormItem>}` is `render={<FormItem />}` here, so the item is
// the field's element.
function FormField({ ...props }: FieldPrimitive.Root.Props) {
  return <FieldPrimitive.Root data-slot="form-field" {...props} />
}

function FormItem({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="form-item" className={cn(formItemClassName, className)} {...props} />
}

// The Label item renders the Base UI field label, as in the field item.
function FormLabel({ className, ...props }: FieldPrimitive.Label.Props) {
  return (
    <FieldPrimitive.Label
      render={<Label />}
      data-slot="form-label"
      className={cn(formLabelClassName, className)}
      {...props}
    />
  )
}

// Base UI's field control (an `<input>`, or the element `render` gives). The Input, Textarea,
// Select, Checkbox and other items are field controls already and need no FormControl.
function FormControl({ ...props }: FieldPrimitive.Control.Props) {
  return <FieldPrimitive.Control data-slot="form-control" {...props} />
}

function FormDescription({ className, ...props }: FieldPrimitive.Description.Props) {
  return (
    <FieldPrimitive.Description
      data-slot="form-description"
      className={cn(formDescriptionClassName, className)}
      {...props}
    />
  )
}

// Base UI's field error: the validation message or the server's error for the field's name, shown
// while the field is invalid.
function FormMessage({ className, ...props }: FieldPrimitive.Error.Props) {
  return (
    <FieldPrimitive.Error
      data-slot="form-message"
      className={cn(formMessageClassName, className)}
      {...props}
    />
  )
}

export { Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField }
