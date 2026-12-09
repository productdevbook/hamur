import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { DateField as DateFieldPrimitive } from '@hamur/ui-solid/date-field'
import type {
  DateFieldClearProps,
  DateFieldInputProps,
  DateFieldSegmentProps,
  DateFieldRootProps,
} from '@hamur/ui-solid/date-field'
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
function DateField(props: DateFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <DateFieldPrimitive.Root
      data-slot="date-field"
      class={cn(dateFieldClassName, props.class)}
      {...rest}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function DateFieldInput(props: DateFieldInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DateFieldPrimitive.Input
      data-slot="date-field-input"
      class={cn(dateFieldInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <DateFieldSegment segment={segment} />}</For>
        ))}
    </DateFieldPrimitive.Input>
  )
}

function DateFieldSegment(props: DateFieldSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <DateFieldPrimitive.Segment
      data-slot="date-field-segment"
      class={cn(dateFieldSegmentClassName, props.class)}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function DateFieldClear(props: DateFieldClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <DateFieldPrimitive.Clear
      data-slot="date-field-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        dateFieldClearClassName,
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
    </DateFieldPrimitive.Clear>
  )
}

export { DateField, DateFieldClear, DateFieldInput, DateFieldSegment }
