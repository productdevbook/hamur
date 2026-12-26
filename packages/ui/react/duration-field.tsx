'use client'

import type * as React from 'react'
import { DurationField as DurationFieldPrimitive } from '@hamur/ui-react/duration-field'
import type { VariantProps } from 'class-variance-authority'
import {
  durationFieldClassName,
  durationFieldClearClassName,
  durationFieldInputClassName,
  durationFieldSegmentClassName,
} from '../styles/duration-field.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

function DurationField({ className, ...props }: DurationFieldPrimitive.Root.Props) {
  return (
    <DurationFieldPrimitive.Root
      data-slot="duration-field"
      className={cn(durationFieldClassName, className)}
      {...props}
    />
  )
}

function DurationFieldInput({ className, children, ...props }: DurationFieldPrimitive.Input.Props) {
  return (
    <DurationFieldPrimitive.Input
      data-slot="duration-field-input"
      className={cn(durationFieldInputClassName, className)}
      {...props}
    >
      {children ??
        (({ segments }) =>
          segments.map((segment) => (
            <DurationFieldSegment key={segment.index} segment={segment} />
          )))}
    </DurationFieldPrimitive.Input>
  )
}

function DurationFieldSegment({ className, ...props }: DurationFieldPrimitive.Segment.Props) {
  return (
    <DurationFieldPrimitive.Segment
      data-slot="duration-field-segment"
      className={cn(durationFieldSegmentClassName, className)}
      {...props}
    />
  )
}

function DurationFieldClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: DurationFieldPrimitive.Clear.Props & ButtonVariants) {
  return (
    <DurationFieldPrimitive.Clear
      data-slot="duration-field-clear"
      className={cn(buttonVariants({ variant, size }), durationFieldClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </DurationFieldPrimitive.Clear>
  )
}

export { DurationField, DurationFieldClear, DurationFieldInput, DurationFieldSegment }
