import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { DateTimeField as DateTimeFieldPrimitive } from '@hamur/ui-solid/date-time-field'
import type {
  DateFieldClearProps,
  DateFieldInputProps,
  DateFieldSegmentProps,
  DateTimeFieldRootProps,
} from '@hamur/ui-solid/date-time-field'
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

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
function DateTimeField(props: DateTimeFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <DateTimeFieldPrimitive.Root
      data-slot="date-time-field"
      class={cn(dateTimeFieldClassName, props.class)}
      {...rest}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function DateTimeFieldInput(props: DateFieldInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DateTimeFieldPrimitive.Input
      data-slot="date-time-field-input"
      class={cn(dateTimeFieldInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <DateTimeFieldSegment segment={segment} />}</For>
        ))}
    </DateTimeFieldPrimitive.Input>
  )
}

function DateTimeFieldSegment(props: DateFieldSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <DateTimeFieldPrimitive.Segment
      data-slot="date-time-field-segment"
      class={cn(dateTimeFieldSegmentClassName, props.class)}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function DateTimeFieldClear(props: DateFieldClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <DateTimeFieldPrimitive.Clear
      data-slot="date-time-field-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        dateTimeFieldClearClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </DateTimeFieldPrimitive.Clear>
  )
}

export { DateTimeField, DateTimeFieldClear, DateTimeFieldInput, DateTimeFieldSegment }
