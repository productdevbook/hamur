import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { DurationField as DurationFieldPrimitive } from '@hamur/ui-solid/duration-field'
import type {
  DateFieldClearProps,
  DateFieldInputProps,
  DateFieldSegmentProps,
  DurationFieldRootProps,
} from '@hamur/ui-solid/duration-field'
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

function DurationField(props: DurationFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <DurationFieldPrimitive.Root
      data-slot="duration-field"
      class={cn(durationFieldClassName, props.class)}
      {...rest}
    />
  )
}

function DurationFieldInput(props: DateFieldInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DurationFieldPrimitive.Input
      data-slot="duration-field-input"
      class={cn(durationFieldInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <DurationFieldSegment segment={segment} />}</For>
        ))}
    </DurationFieldPrimitive.Input>
  )
}

function DurationFieldSegment(props: DateFieldSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <DurationFieldPrimitive.Segment
      data-slot="duration-field-segment"
      class={cn(durationFieldSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function DurationFieldClear(props: DateFieldClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <DurationFieldPrimitive.Clear
      data-slot="duration-field-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        durationFieldClearClassName,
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
    </DurationFieldPrimitive.Clear>
  )
}

export { DurationField, DurationFieldClear, DurationFieldInput, DurationFieldSegment }
