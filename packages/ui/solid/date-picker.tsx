import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-solid/date-picker'
import type {
  DatePickerCalendarProps,
  DatePickerClearProps,
  DatePickerCloseProps,
  DatePickerControlProps,
  DatePickerInputProps,
  DatePickerPopupProps,
  DatePickerPortalProps,
  DatePickerPositionerProps,
  DatePickerPresetProps,
  DatePickerSegmentProps,
  DatePickerTriggerProps,
} from '@hamur/ui-solid/date-picker'
import { calendarClassName } from '../styles/calendar.ts'
import {
  datePickerClearClassName,
  datePickerCloseClassName,
  datePickerControlClassName,
  datePickerInputClassName,
  datePickerPopupClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../styles/date-picker.ts'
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
const DatePicker = DatePickerPrimitive.Root

function DatePickerControl(props: DatePickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <DatePickerPrimitive.Control
      data-slot="date-picker-control"
      class={cn(datePickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function DatePickerInput(props: DatePickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DatePickerPrimitive.Input
      data-slot="date-picker-input"
      class={cn(datePickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <DatePickerSegment segment={segment} />}</For>
        ))}
    </DatePickerPrimitive.Input>
  )
}

function DatePickerSegment(props: DatePickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <DatePickerPrimitive.Segment
      data-slot="date-picker-segment"
      class={cn(datePickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function DatePickerClear(props: DatePickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DatePickerPrimitive.Clear
      data-slot="date-picker-clear"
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
    </DatePickerPrimitive.Clear>
  )
}

function DatePickerTrigger(props: DatePickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DatePickerPrimitive.Trigger
      data-slot="date-picker-trigger"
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
    </DatePickerPrimitive.Trigger>
  )
}

function DatePickerPortal(props: DatePickerPortalProps) {
  return <DatePickerPrimitive.Portal {...props} />
}

function DatePickerPositioner(props: DatePickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <DatePickerPrimitive.Positioner
      data-slot="date-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function DatePickerPopup(props: DatePickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <DatePickerPrimitive.Popup
      data-slot="date-picker-popup"
      class={cn(popoverContentClassName, datePickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function DatePickerCalendar(
  props: DatePickerCalendarProps & Parameters<typeof CalendarContent>[0],
) {
  const rest = omit(props, 'class', 'children', 'months', 'views', 'buttonVariant', 'showOutsideDays')
  return (
    <DatePickerPrimitive.Calendar
      data-slot="date-picker-calendar"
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
    </DatePickerPrimitive.Calendar>
  )
}

function DatePickerPreset(props: DatePickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <DatePickerPrimitive.Preset
      data-slot="date-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        datePickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function DatePickerClose(props: DatePickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <DatePickerPrimitive.Close
      data-slot="date-picker-close"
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
  DatePicker,
  DatePickerCalendar,
  DatePickerClear,
  DatePickerClose,
  DatePickerControl,
  DatePickerInput,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerSegment,
  DatePickerTrigger,
}
