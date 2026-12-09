import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-solid/number-field'
import type {
  NumberFieldDecrementProps,
  NumberFieldGroupProps,
  NumberFieldIncrementProps,
  NumberFieldInputProps,
  NumberFieldRootProps,
  NumberFieldScrubAreaCursorProps,
  NumberFieldScrubAreaProps,
} from '@hamur/ui-solid/number-field'
import {
  numberFieldButtonClassName,
  numberFieldClassName,
  numberFieldDecrementClassName,
  numberFieldGroupClassName,
  numberFieldIncrementClassName,
  numberFieldInputClassName,
  numberFieldScrubAreaClassName,
  numberFieldScrubAreaCursorClassName,
} from '../styles/number-field.ts'
import { cn } from '../styles/utils.ts'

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

function NumberField(props: NumberFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <NumberFieldPrimitive.Root
      data-slot="number-field"
      class={cn(numberFieldClassName, props.class)}
      {...rest}
    />
  )
}

function NumberFieldScrubArea(props: NumberFieldScrubAreaProps) {
  const rest = omit(props, 'class')
  return (
    <NumberFieldPrimitive.ScrubArea
      data-slot="number-field-scrub-area"
      class={cn(numberFieldScrubAreaClassName, props.class)}
      {...rest}
    />
  )
}

function NumberFieldScrubAreaCursor(props: NumberFieldScrubAreaCursorProps) {
  const rest = omit(props, 'class')
  return (
    <NumberFieldPrimitive.ScrubAreaCursor
      data-slot="number-field-scrub-area-cursor"
      class={cn(numberFieldScrubAreaCursorClassName, props.class)}
      {...rest}
    />
  )
}

function NumberFieldGroup(props: NumberFieldGroupProps) {
  const rest = omit(props, 'class')
  return (
    <NumberFieldPrimitive.Group
      data-slot="number-field-group"
      class={cn(numberFieldGroupClassName, props.class)}
      {...rest}
    />
  )
}

function NumberFieldInput(props: NumberFieldInputProps) {
  const rest = omit(props, 'class')
  return (
    <NumberFieldPrimitive.Input
      data-slot="number-field-input"
      class={cn(numberFieldInputClassName, props.class)}
      {...rest}
    />
  )
}

function NumberFieldDecrement(props: NumberFieldDecrementProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <NumberFieldPrimitive.Decrement
      data-slot="number-field-decrement"
      class={cn(numberFieldButtonClassName, numberFieldDecrementClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M5 12h14" />
        </SvgIcon>
      )}
    </NumberFieldPrimitive.Decrement>
  )
}

function NumberFieldIncrement(props: NumberFieldIncrementProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <NumberFieldPrimitive.Increment
      data-slot="number-field-increment"
      class={cn(numberFieldButtonClassName, numberFieldIncrementClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </SvgIcon>
      )}
    </NumberFieldPrimitive.Increment>
  )
}

export {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
}
