import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-solid/month-range-picker'
import type {
  MonthRangePickerCalendarProps,
  MonthRangePickerClearProps,
  MonthRangePickerCloseProps,
  MonthRangePickerControlProps,
  MonthRangePickerInputProps,
  MonthRangePickerPopupProps,
  MonthRangePickerPortalProps,
  MonthRangePickerPositionerProps,
  MonthRangePickerPresetProps,
  MonthRangePickerSegmentProps,
  MonthRangePickerSeparatorProps,
  MonthRangePickerTriggerProps,
} from '@hamur/ui-solid/month-range-picker'
import {
  monthPickerClearClassName,
  monthPickerCloseClassName,
  monthPickerControlClassName,
  monthPickerPopupClassName,
  monthPickerPresetClassName,
  monthPickerSegmentClassName,
  monthPickerTriggerClassName,
} from '../styles/month-picker.ts'
import {
  monthRangePickerControlClassName,
  monthRangePickerInputClassName,
  monthRangePickerSeparatorClassName,
} from '../styles/month-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { monthCalendarClassName } from '../styles/month-calendar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { MonthCalendarContent } from './month-calendar.tsx'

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
const MonthRangePicker = MonthRangePickerPrimitive.Root

function MonthRangePickerControl(props: MonthRangePickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <MonthRangePickerPrimitive.Control
      data-slot="month-range-picker-control"
      class={cn(monthPickerControlClassName, monthRangePickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function MonthRangePickerInput(props: MonthRangePickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthRangePickerPrimitive.Input
      data-slot="month-range-picker-input"
      class={cn(monthRangePickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <MonthRangePickerSegment segment={segment} />}</For>
        ))}
    </MonthRangePickerPrimitive.Input>
  )
}

function MonthRangePickerSegment(props: MonthRangePickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <MonthRangePickerPrimitive.Segment
      data-slot="month-range-picker-segment"
      class={cn(monthPickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function MonthRangePickerSeparator(props: MonthRangePickerSeparatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthRangePickerPrimitive.Separator
      data-slot="month-range-picker-separator"
      class={cn(monthRangePickerSeparatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? '–'}
    </MonthRangePickerPrimitive.Separator>
  )
}

function MonthRangePickerClear(props: MonthRangePickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthRangePickerPrimitive.Clear
      data-slot="month-range-picker-clear"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        monthPickerClearClassName,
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
    </MonthRangePickerPrimitive.Clear>
  )
}

function MonthRangePickerTrigger(props: MonthRangePickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthRangePickerPrimitive.Trigger
      data-slot="month-range-picker-trigger"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        monthPickerTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M8 2v4" />
          <path d="M16 2v4" />
          <rect width="18" height="18" x="3" y="4" rx="2" />
          <path d="M3 10h18" />
        </SvgIcon>
      )}
    </MonthRangePickerPrimitive.Trigger>
  )
}

function MonthRangePickerPortal(props: MonthRangePickerPortalProps) {
  return <MonthRangePickerPrimitive.Portal {...props} />
}

function MonthRangePickerPositioner(props: MonthRangePickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <MonthRangePickerPrimitive.Positioner
      data-slot="month-range-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function MonthRangePickerPopup(props: MonthRangePickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <MonthRangePickerPrimitive.Popup
      data-slot="month-range-picker-popup"
      class={cn(popoverContentClassName, monthPickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function MonthRangePickerCalendar(
  props: MonthRangePickerCalendarProps & Parameters<typeof MonthCalendarContent>[0],
) {
  const rest = omit(props, 'class', 'children', 'years', 'buttonVariant')
  return (
    <MonthRangePickerPrimitive.Calendar
      data-slot="month-range-picker-calendar"
      class={cn(monthCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <MonthCalendarContent years={props.years} buttonVariant={props.buttonVariant} />
      )}
    </MonthRangePickerPrimitive.Calendar>
  )
}

function MonthRangePickerPreset(props: MonthRangePickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <MonthRangePickerPrimitive.Preset
      data-slot="month-range-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        monthPickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function MonthRangePickerClose(props: MonthRangePickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <MonthRangePickerPrimitive.Close
      data-slot="month-range-picker-close"
      class={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        monthPickerCloseClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export {
  MonthRangePicker,
  MonthRangePickerCalendar,
  MonthRangePickerClear,
  MonthRangePickerClose,
  MonthRangePickerControl,
  MonthRangePickerInput,
  MonthRangePickerPopup,
  MonthRangePickerPortal,
  MonthRangePickerPositioner,
  MonthRangePickerPreset,
  MonthRangePickerSegment,
  MonthRangePickerSeparator,
  MonthRangePickerTrigger,
}
