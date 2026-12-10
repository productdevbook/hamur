import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-solid/year-range-picker'
import type {
  YearRangePickerCalendarProps,
  YearRangePickerClearProps,
  YearRangePickerCloseProps,
  YearRangePickerControlProps,
  YearRangePickerInputProps,
  YearRangePickerPopupProps,
  YearRangePickerPortalProps,
  YearRangePickerPositionerProps,
  YearRangePickerPresetProps,
  YearRangePickerSegmentProps,
  YearRangePickerSeparatorProps,
  YearRangePickerTriggerProps,
} from '@hamur/ui-solid/year-range-picker'
import {
  yearPickerClearClassName,
  yearPickerCloseClassName,
  yearPickerControlClassName,
  yearPickerPopupClassName,
  yearPickerPresetClassName,
  yearPickerSegmentClassName,
  yearPickerTriggerClassName,
} from '../styles/year-picker.ts'
import {
  yearRangePickerControlClassName,
  yearRangePickerInputClassName,
  yearRangePickerSeparatorClassName,
} from '../styles/year-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { yearCalendarClassName } from '../styles/year-calendar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { YearCalendarContent } from './year-calendar.tsx'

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
const YearRangePicker = YearRangePickerPrimitive.Root

function YearRangePickerControl(props: YearRangePickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <YearRangePickerPrimitive.Control
      data-slot="year-range-picker-control"
      class={cn(yearPickerControlClassName, yearRangePickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function YearRangePickerInput(props: YearRangePickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearRangePickerPrimitive.Input
      data-slot="year-range-picker-input"
      class={cn(yearRangePickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <YearRangePickerSegment segment={segment} />}</For>
        ))}
    </YearRangePickerPrimitive.Input>
  )
}

function YearRangePickerSegment(props: YearRangePickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <YearRangePickerPrimitive.Segment
      data-slot="year-range-picker-segment"
      class={cn(yearPickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function YearRangePickerSeparator(props: YearRangePickerSeparatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearRangePickerPrimitive.Separator
      data-slot="year-range-picker-separator"
      class={cn(yearRangePickerSeparatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? '–'}
    </YearRangePickerPrimitive.Separator>
  )
}

function YearRangePickerClear(props: YearRangePickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearRangePickerPrimitive.Clear
      data-slot="year-range-picker-clear"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        yearPickerClearClassName,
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
    </YearRangePickerPrimitive.Clear>
  )
}

function YearRangePickerTrigger(props: YearRangePickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearRangePickerPrimitive.Trigger
      data-slot="year-range-picker-trigger"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        yearPickerTriggerClassName,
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
    </YearRangePickerPrimitive.Trigger>
  )
}

function YearRangePickerPortal(props: YearRangePickerPortalProps) {
  return <YearRangePickerPrimitive.Portal {...props} />
}

function YearRangePickerPositioner(props: YearRangePickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <YearRangePickerPrimitive.Positioner
      data-slot="year-range-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function YearRangePickerPopup(props: YearRangePickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <YearRangePickerPrimitive.Popup
      data-slot="year-range-picker-popup"
      class={cn(popoverContentClassName, yearPickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function YearRangePickerCalendar(
  props: YearRangePickerCalendarProps & Parameters<typeof YearCalendarContent>[0],
) {
  const rest = omit(props, 'class', 'children', 'buttonVariant')
  return (
    <YearRangePickerPrimitive.Calendar
      data-slot="year-range-picker-calendar"
      class={cn(yearCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? <YearCalendarContent buttonVariant={props.buttonVariant} />}
    </YearRangePickerPrimitive.Calendar>
  )
}

function YearRangePickerPreset(props: YearRangePickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <YearRangePickerPrimitive.Preset
      data-slot="year-range-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        yearPickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function YearRangePickerClose(props: YearRangePickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <YearRangePickerPrimitive.Close
      data-slot="year-range-picker-close"
      class={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        yearPickerCloseClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export {
  YearRangePicker,
  YearRangePickerCalendar,
  YearRangePickerClear,
  YearRangePickerClose,
  YearRangePickerControl,
  YearRangePickerInput,
  YearRangePickerPopup,
  YearRangePickerPortal,
  YearRangePickerPositioner,
  YearRangePickerPreset,
  YearRangePickerSegment,
  YearRangePickerSeparator,
  YearRangePickerTrigger,
}
