import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-solid/date-range-picker'
import type {
  DateRangePickerCalendarProps,
  DateRangePickerClearProps,
  DateRangePickerCloseProps,
  DateRangePickerControlProps,
  DateRangePickerInputProps,
  DateRangePickerPopupProps,
  DateRangePickerPortalProps,
  DateRangePickerPositionerProps,
  DateRangePickerPresetProps,
  DateRangePickerSegmentProps,
  DateRangePickerSeparatorProps,
  DateRangePickerTriggerProps,
} from '@hamur/ui-solid/date-range-picker'
import { calendarClassName } from '../styles/calendar.ts'
import {
  datePickerClearClassName,
  datePickerCloseClassName,
  datePickerControlClassName,
  datePickerPopupClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../styles/date-picker.ts'
import {
  dateRangePickerControlClassName,
  dateRangePickerInputClassName,
  dateRangePickerSeparatorClassName,
} from '../styles/date-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { CalendarContent } from './calendar.tsx'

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

// No shadcn item: one name per Base UI part (BN-331, question 10).
const DateRangePicker = DateRangePickerPrimitive.Root

function DateRangePickerControl(props: DateRangePickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <DateRangePickerPrimitive.Control
      data-slot="date-range-picker-control"
      class={cn(datePickerControlClassName, dateRangePickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function DateRangePickerInput(props: DateRangePickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DateRangePickerPrimitive.Input
      data-slot="date-range-picker-input"
      class={cn(dateRangePickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <DateRangePickerSegment segment={segment} />}</For>
        ))}
    </DateRangePickerPrimitive.Input>
  )
}

function DateRangePickerSegment(props: DateRangePickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <DateRangePickerPrimitive.Segment
      data-slot="date-range-picker-segment"
      class={cn(datePickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function DateRangePickerSeparator(props: DateRangePickerSeparatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DateRangePickerPrimitive.Separator
      data-slot="date-range-picker-separator"
      class={cn(dateRangePickerSeparatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? '–'}
    </DateRangePickerPrimitive.Separator>
  )
}

function DateRangePickerClear(props: DateRangePickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DateRangePickerPrimitive.Clear
      data-slot="date-range-picker-clear"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        datePickerClearClassName,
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
    </DateRangePickerPrimitive.Clear>
  )
}

function DateRangePickerTrigger(props: DateRangePickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DateRangePickerPrimitive.Trigger
      data-slot="date-range-picker-trigger"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        datePickerTriggerClassName,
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
    </DateRangePickerPrimitive.Trigger>
  )
}

function DateRangePickerPortal(props: DateRangePickerPortalProps) {
  return <DateRangePickerPrimitive.Portal {...props} />
}

function DateRangePickerPositioner(props: DateRangePickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <DateRangePickerPrimitive.Positioner
      data-slot="date-range-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function DateRangePickerPopup(props: DateRangePickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <DateRangePickerPrimitive.Popup
      data-slot="date-range-picker-popup"
      class={cn(popoverContentClassName, datePickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function DateRangePickerCalendar(
  props: DateRangePickerCalendarProps & Parameters<typeof CalendarContent>[0],
) {
  const rest = omit(props, 'class', 'children', 'months', 'views', 'buttonVariant', 'showOutsideDays')
  return (
    <DateRangePickerPrimitive.Calendar
      data-slot="date-range-picker-calendar"
      class={cn(calendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <CalendarContent
          views={props.views}
          months={props.months}
          buttonVariant={props.buttonVariant}
          showOutsideDays={props.showOutsideDays}
        />
      )}
    </DateRangePickerPrimitive.Calendar>
  )
}

function DateRangePickerPreset(props: DateRangePickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <DateRangePickerPrimitive.Preset
      data-slot="date-range-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function DateRangePickerClose(props: DateRangePickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <DateRangePickerPrimitive.Close
      data-slot="date-range-picker-close"
      class={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        datePickerCloseClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export {
  DateRangePicker,
  DateRangePickerCalendar,
  DateRangePickerClear,
  DateRangePickerClose,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerPopup,
  DateRangePickerPortal,
  DateRangePickerPositioner,
  DateRangePickerPreset,
  DateRangePickerSegment,
  DateRangePickerSeparator,
  DateRangePickerTrigger,
}
