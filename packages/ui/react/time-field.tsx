'use client'

import type * as React from 'react'
import { TimeField as TimeFieldPrimitive } from '@hamur/ui-react/time-field'
import type { VariantProps } from 'class-variance-authority'
import {
  timeFieldClassName,
  timeFieldClearClassName,
  timeFieldInputClassName,
  timeFieldSegmentClassName,
} from '../styles/time-field.ts'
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
function TimeField({ className, ...props }: TimeFieldPrimitive.Root.Props) {
  return (
    <TimeFieldPrimitive.Root
      data-slot="time-field"
      className={cn(timeFieldClassName, className)}
      {...props}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function TimeFieldInput({ className, children, ...props }: TimeFieldPrimitive.Input.Props) {
  return (
    <TimeFieldPrimitive.Input
      data-slot="time-field-input"
      className={cn(timeFieldInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <TimeFieldSegment key={segment.index} segment={segment} />))}
    </TimeFieldPrimitive.Input>
  )
}

function TimeFieldSegment({ className, ...props }: TimeFieldPrimitive.Segment.Props) {
  return (
    <TimeFieldPrimitive.Segment
      data-slot="time-field-segment"
      className={cn(timeFieldSegmentClassName, className)}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function TimeFieldClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: TimeFieldPrimitive.Clear.Props & ButtonVariants) {
  return (
    <TimeFieldPrimitive.Clear
      data-slot="time-field-clear"
      className={cn(buttonVariants({ variant, size }), timeFieldClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TimeFieldPrimitive.Clear>
  )
}

export { TimeField, TimeFieldClear, TimeFieldInput, TimeFieldSegment }
