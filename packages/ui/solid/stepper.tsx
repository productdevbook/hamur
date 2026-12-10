import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Stepper as StepperPrimitive } from '@hamur/ui-solid/stepper'
import type {
  StepperDescriptionProps,
  StepperIndicatorProps,
  StepperItemProps,
  StepperListProps,
  StepperNextProps,
  StepperPanelProps,
  StepperPreviousProps,
  StepperRootProps,
  StepperSeparatorProps,
  StepperTitleProps,
  StepperTriggerProps,
  StepperValueProps,
} from '@hamur/ui-solid/stepper'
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

// No shadcn item: one name per Base UI part (docs/design/log/stepper.md, decision 42).
function Stepper(props: StepperRootProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Root
      data-slot="stepper"
      class={cn(stepperClassName, props.class)}
      {...rest}
    />
  )
}

function StepperList(props: StepperListProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.List
      data-slot="stepper-list"
      class={cn(stepperListClassName, props.class)}
      {...rest}
    />
  )
}

function StepperItem(props: StepperItemProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Item
      data-slot="stepper-item"
      class={cn(stepperItemClassName, props.class)}
      {...rest}
    />
  )
}

function StepperTrigger(props: StepperTriggerProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Trigger
      data-slot="stepper-trigger"
      class={cn(stepperTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function StepperIndicator(props: StepperIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <StepperPrimitive.Indicator
      data-slot="stepper-indicator"
      class={cn(stepperIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <span class={stepperIndicatorNumberClassName} />
          <SvgIcon class={stepperIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon class={stepperIndicatorErrorClassName}>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
        </>
      )}
    </StepperPrimitive.Indicator>
  )
}

function StepperTitle(props: StepperTitleProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Title
      data-slot="stepper-title"
      class={cn(stepperTitleClassName, props.class)}
      {...rest}
    />
  )
}

function StepperDescription(props: StepperDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Description
      data-slot="stepper-description"
      class={cn(stepperDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function StepperSeparator(props: StepperSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Separator
      data-slot="stepper-separator"
      class={cn(stepperSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function StepperPanel(props: StepperPanelProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Panel
      data-slot="stepper-panel"
      class={cn(stepperPanelClassName, props.class)}
      {...rest}
    />
  )
}

function StepperPrevious(props: StepperPreviousProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <StepperPrimitive.Previous
      data-slot="stepper-previous"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'default' }),
        stepperNavigationClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function StepperNext(props: StepperNextProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <StepperPrimitive.Next
      data-slot="stepper-next"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'default' }),
        stepperNavigationClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function StepperValue(props: StepperValueProps) {
  const rest = omit(props, 'class')
  return (
    <StepperPrimitive.Value
      data-slot="stepper-value"
      class={cn(stepperValueClassName, props.class)}
      {...rest}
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
