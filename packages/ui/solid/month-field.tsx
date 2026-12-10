import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { MonthField as MonthFieldPrimitive } from '@hamur/ui-solid/month-field'
import type {
  DateFieldClearProps,
  DateFieldInputProps,
  DateFieldSegmentProps,
  MonthFieldRootProps,
} from '@hamur/ui-solid/month-field'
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

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
function MonthField(props: MonthFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <MonthFieldPrimitive.Root
      data-slot="month-field"
      class={cn(monthFieldClassName, props.class)}
      {...rest}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function MonthFieldInput(props: DateFieldInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthFieldPrimitive.Input
      data-slot="month-field-input"
      class={cn(monthFieldInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <MonthFieldSegment segment={segment} />}</For>
        ))}
    </MonthFieldPrimitive.Input>
  )
}

function MonthFieldSegment(props: DateFieldSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <MonthFieldPrimitive.Segment
      data-slot="month-field-segment"
      class={cn(monthFieldSegmentClassName, props.class)}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function MonthFieldClear(props: DateFieldClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MonthFieldPrimitive.Clear
      data-slot="month-field-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        monthFieldClearClassName,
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
    </MonthFieldPrimitive.Clear>
  )
}

export { MonthField, MonthFieldClear, MonthFieldInput, MonthFieldSegment }
