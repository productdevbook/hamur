import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-solid/month-picker'
import type {
  MonthPickerCalendarProps,
  MonthPickerClearProps,
  MonthPickerCloseProps,
  MonthPickerControlProps,
  MonthPickerInputProps,
  MonthPickerPopupProps,
  MonthPickerPortalProps,
  MonthPickerPositionerProps,
  MonthPickerPresetProps,
  MonthPickerSegmentProps,
  MonthPickerTriggerProps,
} from '@hamur/ui-solid/month-picker'
import {
  monthPickerClearClassName,
  monthPickerCloseClassName,
  monthPickerControlClassName,
  monthPickerInputClassName,
  monthPickerPopupClassName,
  monthPickerPresetClassName,
  monthPickerSegmentClassName,
  monthPickerTriggerClassName,
} from '../styles/month-picker.ts'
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
const MonthPicker = MonthPickerPrimitive.Root

function MonthPickerControl(props: MonthPickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <MonthPickerPrimitive.Control
      data-slot="month-picker-control"
      class={cn(monthPickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function MonthPickerInput(props: MonthPickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthPickerPrimitive.Input
      data-slot="month-picker-input"
      class={cn(monthPickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <MonthPickerSegment segment={segment} />}</For>
        ))}
    </MonthPickerPrimitive.Input>
  )
}

function MonthPickerSegment(props: MonthPickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <MonthPickerPrimitive.Segment
      data-slot="month-picker-segment"
      class={cn(monthPickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function MonthPickerClear(props: MonthPickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthPickerPrimitive.Clear
      data-slot="month-picker-clear"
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
    </MonthPickerPrimitive.Clear>
  )
}

function MonthPickerTrigger(props: MonthPickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <MonthPickerPrimitive.Trigger
      data-slot="month-picker-trigger"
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
    </MonthPickerPrimitive.Trigger>
  )
}

function MonthPickerPortal(props: MonthPickerPortalProps) {
  return <MonthPickerPrimitive.Portal {...props} />
}

function MonthPickerPositioner(props: MonthPickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <MonthPickerPrimitive.Positioner
      data-slot="month-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function MonthPickerPopup(props: MonthPickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <MonthPickerPrimitive.Popup
      data-slot="month-picker-popup"
      class={cn(popoverContentClassName, monthPickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function MonthPickerCalendar(
  props: MonthPickerCalendarProps & Parameters<typeof MonthCalendarContent>[0],
) {
  const rest = omit(props, 'class', 'children', 'years', 'buttonVariant')
  return (
    <MonthPickerPrimitive.Calendar
      data-slot="month-picker-calendar"
      class={cn(monthCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <MonthCalendarContent years={props.years} buttonVariant={props.buttonVariant} />
      )}
    </MonthPickerPrimitive.Calendar>
  )
}

function MonthPickerPreset(props: MonthPickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <MonthPickerPrimitive.Preset
      data-slot="month-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        monthPickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function MonthPickerClose(props: MonthPickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <MonthPickerPrimitive.Close
      data-slot="month-picker-close"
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
  MonthPicker,
  MonthPickerCalendar,
  MonthPickerClear,
  MonthPickerClose,
  MonthPickerControl,
  MonthPickerInput,
  MonthPickerPopup,
  MonthPickerPortal,
  MonthPickerPositioner,
  MonthPickerPreset,
  MonthPickerSegment,
  MonthPickerTrigger,
}
