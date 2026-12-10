import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { TimeField as TimeFieldPrimitive } from '@hamur/ui-solid/time-field'
import type {
  DateFieldClearProps,
  DateFieldInputProps,
  DateFieldSegmentProps,
  TimeFieldRootProps,
} from '@hamur/ui-solid/time-field'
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
function TimeField(props: TimeFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <TimeFieldPrimitive.Root
      data-slot="time-field"
      class={cn(timeFieldClassName, props.class)}
      {...rest}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function TimeFieldInput(props: DateFieldInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TimeFieldPrimitive.Input
      data-slot="time-field-input"
      class={cn(timeFieldInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <TimeFieldSegment segment={segment} />}</For>
        ))}
    </TimeFieldPrimitive.Input>
  )
}

function TimeFieldSegment(props: DateFieldSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <TimeFieldPrimitive.Segment
      data-slot="time-field-segment"
      class={cn(timeFieldSegmentClassName, props.class)}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function TimeFieldClear(props: DateFieldClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <TimeFieldPrimitive.Clear
      data-slot="time-field-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        timeFieldClearClassName,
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
    </TimeFieldPrimitive.Clear>
  )
}

export { TimeField, TimeFieldClear, TimeFieldInput, TimeFieldSegment }
