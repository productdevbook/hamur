'use client'

import type * as React from 'react'
import { Field as FieldPrimitive, unstable_useHasFieldRoot } from '@hamur/ui-react/field'
import { Fieldset as FieldsetPrimitive } from '@hamur/ui-react/fieldset'
import { useRender } from '@hamur/ui-react/use-render'
import type { VariantProps } from 'class-variance-authority'
import {
  fieldContentClassName,
  fieldDescriptionClassName,
  fieldErrorClassName,
  fieldGroupClassName,
  fieldLabelClassName,
  fieldLegendClassName,
  fieldSeparatorClassName,
  fieldSeparatorContentClassName,
  fieldSeparatorLineClassName,
  fieldSetClassName,
  fieldTitleClassName,
  fieldVariants,
  fieldItemClassName,
} from '../styles/field.ts'
import { cn } from '../styles/utils.ts'
import { Label } from './label.tsx'
import { Separator } from './separator.tsx'

// base-vega's field is plain elements; here the parts are Base UI's Field and Fieldset, so the
// label, description and error are wired to the control and `data-invalid`/`data-disabled` come
// from the field's state (10 · As built, BN-320).

function FieldSet({ className, ...props }: FieldsetPrimitive.Root.Props) {
  return (
    <FieldsetPrimitive.Root
      data-slot="field-set"
      className={cn(fieldSetClassName, className)}
      {...props}
    />
  )
}

function FieldLegend({
  className,
  variant = 'legend',
  ...props
}: FieldsetPrimitive.Legend.Props & { variant?: 'legend' | 'label' }) {
  return (
    <FieldsetPrimitive.Legend
      data-slot="field-legend"
      data-variant={variant}
      className={cn(fieldLegendClassName, className)}
      {...props}
    />
  )
}

function FieldGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="field-group" className={cn(fieldGroupClassName, className)} {...props} />
}

function Field({
  className,
  orientation = 'vertical',
  ...props
}: FieldPrimitive.Root.Props & VariantProps<typeof fieldVariants>) {
  return (
    <FieldPrimitive.Root
      role="group"
      data-slot="field"
      data-orientation={orientation}
      className={cn(fieldVariants({ orientation }), className)}
      {...props}
    />
  )
}

function FieldContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="field-content" className={cn(fieldContentClassName, className)} {...props} />
  )
}

// The Label item renders the Base UI field label, so its classes stay in `label`.
function FieldLabel({ className, ...props }: FieldPrimitive.Label.Props) {
  return (
    <FieldPrimitive.Label
      render={<Label />}
      data-slot="field-label"
      className={cn(fieldLabelClassName, className)}
      {...props}
    />
  )
}

function FieldTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="field-label" className={cn(fieldTitleClassName, className)} {...props} />
}

// Base UI's description needs a Field; shadcn's is a `<p>` that may sit in a FieldSet with none, so
// outside a Field it is that `<p>`, rendered by `useRender` so a `render` prop still applies; a
// render function gets the state of a field nobody has touched.
const plainDescriptionState: FieldPrimitive.Description.State & Record<string, unknown> = {
  disabled: false,
  touched: false,
  dirty: false,
  valid: null,
  filled: false,
  focused: false,
}

function PlainDescription({ render, ...props }: FieldPrimitive.Description.Props) {
  return useRender<typeof plainDescriptionState, HTMLParagraphElement>({
    defaultTagName: 'p',
    props,
    render,
    state: plainDescriptionState,
  })
}

function FieldDescription({ className, ...props }: FieldPrimitive.Description.Props) {
  const Description = unstable_useHasFieldRoot() ? FieldPrimitive.Description : PlainDescription
  return (
    <Description
      data-slot="field-description"
      className={cn(fieldDescriptionClassName, className)}
      {...props}
    />
  )
}

function FieldSeparator({
  children,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  children?: React.ReactNode
}) {
  return (
    <div
      data-slot="field-separator"
      data-content={!!children}
      className={cn(fieldSeparatorClassName, className)}
      {...props}
    >
      <Separator className={fieldSeparatorLineClassName} />
      {children && (
        <span className={fieldSeparatorContentClassName} data-slot="field-separator-content">
          {children}
        </span>
      )}
    </div>
  )
}

// Base UI's field error: shown while the field is invalid (or as its `match` prop says). shadcn's
// `errors` prop, a form library's error list, belongs to Form (BN-324).
function FieldError({ className, ...props }: FieldPrimitive.Error.Props) {
  return (
    <FieldPrimitive.Error
      role="alert"
      data-slot="field-error"
      className={cn(fieldErrorClassName, className)}
      {...props}
    />
  )
}

function FieldItem({ className, ...props }: React.ComponentProps<typeof FieldPrimitive.Item>) {
  return (
    <FieldPrimitive.Item
      data-slot="field-item"
      className={cn(fieldItemClassName, className)}
      {...props}
    />
  )
}

const FieldValidity = FieldPrimitive.Validity

export {
  FieldValidity,
  FieldItem,
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
}
