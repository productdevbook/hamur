'use client'

import type * as React from 'react'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-react/number-field'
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
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

function NumberField({ className, ...props }: NumberFieldPrimitive.Root.Props) {
  return (
    <NumberFieldPrimitive.Root
      data-slot="number-field"
      className={cn(numberFieldClassName, className)}
      {...props}
    />
  )
}

function NumberFieldScrubArea({ className, ...props }: NumberFieldPrimitive.ScrubArea.Props) {
  return (
    <NumberFieldPrimitive.ScrubArea
      data-slot="number-field-scrub-area"
      className={cn(numberFieldScrubAreaClassName, className)}
      {...props}
    />
  )
}

function NumberFieldScrubAreaCursor({
  className,
  ...props
}: NumberFieldPrimitive.ScrubAreaCursor.Props) {
  return (
    <NumberFieldPrimitive.ScrubAreaCursor
      data-slot="number-field-scrub-area-cursor"
      className={cn(numberFieldScrubAreaCursorClassName, className)}
      {...props}
    />
  )
}

function NumberFieldGroup({ className, ...props }: NumberFieldPrimitive.Group.Props) {
  return (
    <NumberFieldPrimitive.Group
      data-slot="number-field-group"
      className={cn(numberFieldGroupClassName, className)}
      {...props}
    />
  )
}

function NumberFieldInput({ className, ...props }: NumberFieldPrimitive.Input.Props) {
  return (
    <NumberFieldPrimitive.Input
      data-slot="number-field-input"
      className={cn(numberFieldInputClassName, className)}
      {...props}
    />
  )
}

function NumberFieldDecrement({
  className,
  children,
  ...props
}: NumberFieldPrimitive.Decrement.Props) {
  return (
    <NumberFieldPrimitive.Decrement
      data-slot="number-field-decrement"
      className={cn(numberFieldButtonClassName, numberFieldDecrementClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M5 12h14" />
        </SvgIcon>
      )}
    </NumberFieldPrimitive.Decrement>
  )
}

function NumberFieldIncrement({
  className,
  children,
  ...props
}: NumberFieldPrimitive.Increment.Props) {
  return (
    <NumberFieldPrimitive.Increment
      data-slot="number-field-increment"
      className={cn(numberFieldButtonClassName, numberFieldIncrementClassName, className)}
      {...props}
    >
      {children ?? (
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
