'use client'

import type * as React from 'react'
import { DateField as DateFieldPrimitive } from '@hamur/ui-react/date-field'
import type { VariantProps } from 'class-variance-authority'
import {
  dateFieldClassName,
  dateFieldClearClassName,
  dateFieldInputClassName,
  dateFieldSegmentClassName,
} from '../styles/date-field.ts'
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
function DateField({ className, ...props }: DateFieldPrimitive.Root.Props) {
  return (
    <DateFieldPrimitive.Root
      data-slot="date-field"
      className={cn(dateFieldClassName, className)}
      {...props}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function DateFieldInput({ className, children, ...props }: DateFieldPrimitive.Input.Props) {
  return (
    <DateFieldPrimitive.Input
      data-slot="date-field-input"
      className={cn(dateFieldInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <DateFieldSegment key={segment.index} segment={segment} />))}
    </DateFieldPrimitive.Input>
  )
}

function DateFieldSegment({ className, ...props }: DateFieldPrimitive.Segment.Props) {
  return (
    <DateFieldPrimitive.Segment
      data-slot="date-field-segment"
      className={cn(dateFieldSegmentClassName, className)}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function DateFieldClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: DateFieldPrimitive.Clear.Props & ButtonVariants) {
  return (
    <DateFieldPrimitive.Clear
      data-slot="date-field-clear"
      className={cn(buttonVariants({ variant, size }), dateFieldClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </DateFieldPrimitive.Clear>
  )
}

export { DateField, DateFieldClear, DateFieldInput, DateFieldSegment }
