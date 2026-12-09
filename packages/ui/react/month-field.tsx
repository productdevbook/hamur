'use client'

import type * as React from 'react'
import { MonthField as MonthFieldPrimitive } from '@hamur/ui-react/month-field'
import type { VariantProps } from 'class-variance-authority'
import {
  monthFieldClassName,
  monthFieldClearClassName,
  monthFieldInputClassName,
  monthFieldSegmentClassName,
} from '../styles/month-field.ts'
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
function MonthField({ className, ...props }: MonthFieldPrimitive.Root.Props) {
  return (
    <MonthFieldPrimitive.Root
      data-slot="month-field"
      className={cn(monthFieldClassName, className)}
      {...props}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function MonthFieldInput({ className, children, ...props }: MonthFieldPrimitive.Input.Props) {
  return (
    <MonthFieldPrimitive.Input
      data-slot="month-field-input"
      className={cn(monthFieldInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => <MonthFieldSegment key={segment.index} segment={segment} />))}
    </MonthFieldPrimitive.Input>
  )
}

function MonthFieldSegment({ className, ...props }: MonthFieldPrimitive.Segment.Props) {
  return (
    <MonthFieldPrimitive.Segment
      data-slot="month-field-segment"
      className={cn(monthFieldSegmentClassName, className)}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function MonthFieldClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: MonthFieldPrimitive.Clear.Props & ButtonVariants) {
  return (
    <MonthFieldPrimitive.Clear
      data-slot="month-field-clear"
      className={cn(buttonVariants({ variant, size }), monthFieldClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </MonthFieldPrimitive.Clear>
  )
}

export { MonthField, MonthFieldClear, MonthFieldInput, MonthFieldSegment }
