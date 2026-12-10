'use client'

import type * as React from 'react'
import { DateTimeField as DateTimeFieldPrimitive } from '@hamur/ui-react/date-time-field'
import type { VariantProps } from 'class-variance-authority'
import {
  dateTimeFieldClassName,
  dateTimeFieldClearClassName,
  dateTimeFieldInputClassName,
  dateTimeFieldSegmentClassName,
} from '../styles/date-time-field.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
function DateTimeField({ className, ...props }: DateTimeFieldPrimitive.Root.Props) {
  return (
    <DateTimeFieldPrimitive.Root
      data-slot="date-time-field"
      className={cn(dateTimeFieldClassName, className)}
      {...props}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function DateTimeFieldInput({ className, children, ...props }: DateTimeFieldPrimitive.Input.Props) {
  return (
    <DateTimeFieldPrimitive.Input
      data-slot="date-time-field-input"
      className={cn(dateTimeFieldInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => (
            <DateTimeFieldSegment key={segment.index} segment={segment} />
          )))}
    </DateTimeFieldPrimitive.Input>
  )
}

function DateTimeFieldSegment({ className, ...props }: DateTimeFieldPrimitive.Segment.Props) {
  return (
    <DateTimeFieldPrimitive.Segment
      data-slot="date-time-field-segment"
      className={cn(dateTimeFieldSegmentClassName, className)}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function DateTimeFieldClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: DateTimeFieldPrimitive.Clear.Props & ButtonVariants) {
  return (
    <DateTimeFieldPrimitive.Clear
      data-slot="date-time-field-clear"
      className={cn(buttonVariants({ variant, size }), dateTimeFieldClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </DateTimeFieldPrimitive.Clear>
  )
}

export { DateTimeField, DateTimeFieldClear, DateTimeFieldInput, DateTimeFieldSegment }
