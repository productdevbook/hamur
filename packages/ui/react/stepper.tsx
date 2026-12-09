'use client'

import type * as React from 'react'
import { Stepper as StepperPrimitive } from '@hamur/ui-react/stepper'
import type { VariantProps } from 'class-variance-authority'
import {
  stepperClassName,
  stepperDescriptionClassName,
  stepperIndicatorCheckClassName,
  stepperIndicatorClassName,
  stepperIndicatorErrorClassName,
  stepperIndicatorNumberClassName,
  stepperItemClassName,
  stepperListClassName,
  stepperNavigationClassName,
  stepperPanelClassName,
  stepperSeparatorClassName,
  stepperTitleClassName,
  stepperTriggerClassName,
  stepperValueClassName,
} from '../styles/stepper.ts'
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

// No shadcn item: one name per Base UI part (docs/design/log/stepper.md, decision 42).
function Stepper({ className, ...props }: StepperPrimitive.Root.Props) {
  return (
    <StepperPrimitive.Root
      data-slot="stepper"
      className={cn(stepperClassName, className)}
      {...props}
    />
  )
}

function StepperList({ className, ...props }: StepperPrimitive.List.Props) {
  return (
    <StepperPrimitive.List
      data-slot="stepper-list"
      className={cn(stepperListClassName, className)}
      {...props}
    />
  )
}

function StepperItem({ className, ...props }: StepperPrimitive.Item.Props) {
  return (
    <StepperPrimitive.Item
      data-slot="stepper-item"
      className={cn(stepperItemClassName, className)}
      {...props}
    />
  )
}

function StepperTrigger({ className, ...props }: StepperPrimitive.Trigger.Props) {
  return (
    <StepperPrimitive.Trigger
      data-slot="stepper-trigger"
      className={cn(stepperTriggerClassName, className)}
      {...props}
    />
  )
}

function StepperIndicator({ className, children, ...props }: StepperPrimitive.Indicator.Props) {
  return (
    <StepperPrimitive.Indicator
      data-slot="stepper-indicator"
      className={cn(stepperIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <span className={stepperIndicatorNumberClassName} />
          <SvgIcon className={stepperIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon className={stepperIndicatorErrorClassName}>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
        </>
      )}
    </StepperPrimitive.Indicator>
  )
}

function StepperTitle({ className, ...props }: StepperPrimitive.Title.Props) {
  return (
    <StepperPrimitive.Title
      data-slot="stepper-title"
      className={cn(stepperTitleClassName, className)}
      {...props}
    />
  )
}

function StepperDescription({ className, ...props }: StepperPrimitive.Description.Props) {
  return (
    <StepperPrimitive.Description
      data-slot="stepper-description"
      className={cn(stepperDescriptionClassName, className)}
      {...props}
    />
  )
}

function StepperSeparator({ className, ...props }: StepperPrimitive.Separator.Props) {
  return (
    <StepperPrimitive.Separator
      data-slot="stepper-separator"
      className={cn(stepperSeparatorClassName, className)}
      {...props}
    />
  )
}

function StepperPanel({ className, ...props }: StepperPrimitive.Panel.Props) {
  return (
    <StepperPrimitive.Panel
      data-slot="stepper-panel"
      className={cn(stepperPanelClassName, className)}
      {...props}
    />
  )
}

function StepperPrevious({
  className,
  variant = 'outline',
  size = 'default',
  ...props
}: StepperPrimitive.Previous.Props & ButtonVariants) {
  return (
    <StepperPrimitive.Previous
      data-slot="stepper-previous"
      className={cn(buttonVariants({ variant, size }), stepperNavigationClassName, className)}
      {...props}
    />
  )
}

function StepperNext({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: StepperPrimitive.Next.Props & ButtonVariants) {
  return (
    <StepperPrimitive.Next
      data-slot="stepper-next"
      className={cn(buttonVariants({ variant, size }), stepperNavigationClassName, className)}
      {...props}
    />
  )
}

function StepperValue({ className, ...props }: StepperPrimitive.Value.Props) {
  return (
    <StepperPrimitive.Value
      data-slot="stepper-value"
      className={cn(stepperValueClassName, className)}
      {...props}
    />
  )
}

export {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
}
