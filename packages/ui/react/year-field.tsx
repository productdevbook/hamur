'use client'

import type * as React from 'react'
import { YearField as YearFieldPrimitive } from '@hamur/ui-react/year-field'
import type { VariantProps } from 'class-variance-authority'
import {
  yearFieldClassName,
  yearFieldClearClassName,
  yearFieldInputClassName,
  yearFieldSegmentClassName,
} from '../styles/year-field.ts'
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

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
function YearField({ className, ...props }: YearFieldPrimitive.Root.Props) {
  return (
    <YearFieldPrimitive.Root
      data-slot="year-field"
      className={cn(yearFieldClassName, className)}
      {...props}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function YearFieldInput({ className, children, ...props }: YearFieldPrimitive.Input.Props) {
  return (
    <YearFieldPrimitive.Input
      data-slot="year-field-input"
      className={cn(yearFieldInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <YearFieldSegment key={segment.index} segment={segment} />))}
    </YearFieldPrimitive.Input>
  )
}

function YearFieldSegment({ className, ...props }: YearFieldPrimitive.Segment.Props) {
  return (
    <YearFieldPrimitive.Segment
      data-slot="year-field-segment"
      className={cn(yearFieldSegmentClassName, className)}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function YearFieldClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: YearFieldPrimitive.Clear.Props & ButtonVariants) {
  return (
    <YearFieldPrimitive.Clear
      data-slot="year-field-clear"
      className={cn(buttonVariants({ variant, size }), yearFieldClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </YearFieldPrimitive.Clear>
  )
}

export { YearField, YearFieldClear, YearFieldInput, YearFieldSegment }
