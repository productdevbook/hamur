import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { YearField as YearFieldPrimitive } from '@hamur/ui-solid/year-field'
import type {
  DateFieldClearProps,
  DateFieldInputProps,
  DateFieldSegmentProps,
  YearFieldRootProps,
} from '@hamur/ui-solid/year-field'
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
function YearField(props: YearFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <YearFieldPrimitive.Root
      data-slot="year-field"
      class={cn(yearFieldClassName, props.class)}
      {...rest}
    />
  )
}

/** Without children it renders every segment, styled, in the locale's order. */
function YearFieldInput(props: DateFieldInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearFieldPrimitive.Input
      data-slot="year-field-input"
      class={cn(yearFieldInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <YearFieldSegment segment={segment} />}</For>
        ))}
    </YearFieldPrimitive.Input>
  )
}

function YearFieldSegment(props: DateFieldSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <YearFieldPrimitive.Segment
      data-slot="year-field-segment"
      class={cn(yearFieldSegmentClassName, props.class)}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's X; Base UI names it "Clear" whatever its content. */
function YearFieldClear(props: DateFieldClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <YearFieldPrimitive.Clear
      data-slot="year-field-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        yearFieldClearClassName,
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
    </YearFieldPrimitive.Clear>
  )
}

export { YearField, YearFieldClear, YearFieldInput, YearFieldSegment }
