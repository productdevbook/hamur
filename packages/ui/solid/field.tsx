import { children, omit, Show } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Field as FieldPrimitive, unstable_useHasFieldRoot } from '@hamur/ui-solid/field'
import type {
  FieldDescriptionProps,
  FieldErrorProps,
  FieldLabelProps,
  FieldRootProps,
} from '@hamur/ui-solid/field'
import { Fieldset as FieldsetPrimitive } from '@hamur/ui-solid/fieldset'
import type { FieldsetLegendProps, FieldsetRootProps } from '@hamur/ui-solid/fieldset'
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

function FieldSet(props: FieldsetRootProps) {
  const rest = omit(props, 'class')
  return (
    <FieldsetPrimitive.Root
      data-slot="field-set"
      class={cn(fieldSetClassName, props.class)}
      {...rest}
    />
  )
}

function FieldLegend(props: FieldsetLegendProps & { variant?: 'legend' | 'label' }) {
  const rest = omit(props, 'class', 'variant')
  return (
    <FieldsetPrimitive.Legend
      data-slot="field-legend"
      data-variant={props.variant ?? 'legend'}
      class={cn(fieldLegendClassName, props.class)}
      {...rest}
    />
  )
}

function FieldGroup(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="field-group" class={cn(fieldGroupClassName, props.class)} {...rest} />
}

function Field(props: FieldRootProps & VariantProps<typeof fieldVariants>) {
  const rest = omit(props, 'class', 'orientation')
  return (
    <FieldPrimitive.Root
      role="group"
      data-slot="field"
      data-orientation={props.orientation ?? 'vertical'}
      class={cn(fieldVariants({ orientation: props.orientation ?? 'vertical' }), props.class)}
      {...rest}
    />
  )
}

function FieldContent(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="field-content" class={cn(fieldContentClassName, props.class)} {...rest} />
}

// The Label item renders the Base UI field label, so its classes stay in `label`.
function FieldLabel(props: FieldLabelProps) {
  const rest = omit(props, 'class')
  return (
    <FieldPrimitive.Label
      render={(labelProps) => <Label {...labelProps} />}
      data-slot="field-label"
      class={cn(fieldLabelClassName, props.class)}
      {...rest}
    />
  )
}

function FieldTitle(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="field-label" class={cn(fieldTitleClassName, props.class)} {...rest} />
}

// Base UI's description needs a Field; shadcn's is a `<p>` that may sit in a FieldSet with none, so
// outside a Field it is that `<p>`.
function FieldDescription(props: FieldDescriptionProps) {
  const rest = omit(props, 'class')
  return unstable_useHasFieldRoot() ? (
    <FieldPrimitive.Description
      data-slot="field-description"
      class={cn(fieldDescriptionClassName, props.class)}
      {...rest}
    />
  ) : (
    <p
      data-slot="field-description"
      class={cn(fieldDescriptionClassName, props.class)}
      {...(rest as ComponentProps<'p'>)}
    />
  )
}

function FieldSeparator(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class', 'children')
  // Resolved once, so the content is created once and its presence can be read.
  const content = children(() => props.children)
  const hasContent = () => content.toArray().length > 0
  return (
    <div
      data-slot="field-separator"
      data-content={String(hasContent())}
      class={cn(fieldSeparatorClassName, props.class)}
      {...rest}
    >
      <Separator class={fieldSeparatorLineClassName} />
      <Show when={hasContent()}>
        <span class={fieldSeparatorContentClassName} data-slot="field-separator-content">
          {content()}
        </span>
      </Show>
    </div>
  )
}

// Base UI's field error: shown while the field is invalid (or as its `match` prop says). shadcn's
// `errors` prop, a form library's error list, belongs to Form (BN-324).
function FieldError(props: FieldErrorProps) {
  const rest = omit(props, 'class')
  return (
    <FieldPrimitive.Error
      role="alert"
      data-slot="field-error"
      class={cn(fieldErrorClassName, props.class)}
      {...rest}
    />
  )
}

function FieldItem(props: ComponentProps<typeof FieldPrimitive.Item>) {
  const rest = omit(props, 'class')
  return (
    <FieldPrimitive.Item
      data-slot="field-item"
      class={cn(fieldItemClassName, props.class)}
      {...rest}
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
