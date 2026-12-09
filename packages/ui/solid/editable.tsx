import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Editable as EditablePrimitive } from '@hamur/ui-solid/editable'
import type {
  EditableCancelTriggerProps,
  EditableEditTriggerProps,
  EditableInputProps,
  EditablePreviewProps,
  EditableRootProps,
  EditableSubmitTriggerProps,
} from '@hamur/ui-solid/editable'
import type { VariantProps } from 'class-variance-authority'
import {
  editableClassName,
  editableInputClassName,
  editablePreviewClassName,
  editableTriggerClassName,
} from '../styles/editable.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

// No shadcn item: one name per Base UI part (docs/design/log/editable.md, decision 50).
function Editable(props: EditableRootProps) {
  const rest = omit(props, 'class')
  return (
    <EditablePrimitive.Root
      data-slot="editable"
      class={cn(editableClassName, props.class)}
      {...rest}
    />
  )
}

function EditablePreview(props: EditablePreviewProps) {
  const rest = omit(props, 'class')
  return (
    <EditablePrimitive.Preview
      data-slot="editable-preview"
      class={cn(editablePreviewClassName, props.class)}
      {...rest}
    />
  )
}

function EditableInput(props: EditableInputProps) {
  const rest = omit(props, 'class')
  return (
    <EditablePrimitive.Input
      data-slot="editable-input"
      class={cn(editableInputClassName, props.class)}
      {...rest}
    />
  )
}

function EditableEditTrigger(props: EditableEditTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <EditablePrimitive.EditTrigger
      data-slot="editable-edit-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        editableTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
          <path d="m15 5 4 4" />
        </SvgIcon>
      )}
    </EditablePrimitive.EditTrigger>
  )
}

function EditableSubmitTrigger(props: EditableSubmitTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <EditablePrimitive.SubmitTrigger
      data-slot="editable-submit-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        editableTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </EditablePrimitive.SubmitTrigger>
  )
}

function EditableCancelTrigger(props: EditableCancelTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <EditablePrimitive.CancelTrigger
      data-slot="editable-cancel-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        editableTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </EditablePrimitive.CancelTrigger>
  )
}

export {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
}
