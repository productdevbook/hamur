import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-solid/year-picker'
import type {
  YearPickerCalendarProps,
  YearPickerClearProps,
  YearPickerCloseProps,
  YearPickerControlProps,
  YearPickerInputProps,
  YearPickerPopupProps,
  YearPickerPortalProps,
  YearPickerPositionerProps,
  YearPickerPresetProps,
  YearPickerSegmentProps,
  YearPickerTriggerProps,
} from '@hamur/ui-solid/year-picker'
import {
  yearPickerClearClassName,
  yearPickerCloseClassName,
  yearPickerControlClassName,
  yearPickerInputClassName,
  yearPickerPopupClassName,
  yearPickerPresetClassName,
  yearPickerSegmentClassName,
  yearPickerTriggerClassName,
} from '../styles/year-picker.ts'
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
const YearPicker = YearPickerPrimitive.Root

function YearPickerControl(props: YearPickerControlProps) {
  const rest = omit(props, 'class')
  return (
    <YearPickerPrimitive.Control
      data-slot="year-picker-control"
      class={cn(yearPickerControlClassName, props.class)}
      {...rest}
    />
  )
}

function YearPickerInput(props: YearPickerInputProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearPickerPrimitive.Input
      data-slot="year-picker-input"
      class={cn(yearPickerInputClassName, props.class)}
      {...rest}
    >
      {props.children ??
        (({ segments }) => (
          <For each={segments}>{(segment) => <YearPickerSegment segment={segment} />}</For>
        ))}
    </YearPickerPrimitive.Input>
  )
}

function YearPickerSegment(props: YearPickerSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <YearPickerPrimitive.Segment
      data-slot="year-picker-segment"
      class={cn(yearPickerSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function YearPickerClear(props: YearPickerClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearPickerPrimitive.Clear
      data-slot="year-picker-clear"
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
    </YearPickerPrimitive.Clear>
  )
}

function YearPickerTrigger(props: YearPickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <YearPickerPrimitive.Trigger
      data-slot="year-picker-trigger"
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
    </YearPickerPrimitive.Trigger>
  )
}

function YearPickerPortal(props: YearPickerPortalProps) {
  return <YearPickerPrimitive.Portal {...props} />
}

function YearPickerPositioner(props: YearPickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <YearPickerPrimitive.Positioner
      data-slot="year-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function YearPickerPopup(props: YearPickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <YearPickerPrimitive.Popup
      data-slot="year-picker-popup"
      class={cn(popoverContentClassName, yearPickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function YearPickerCalendar(
  props: YearPickerCalendarProps & Parameters<typeof YearCalendarContent>[0],
) {
  const rest = omit(props, 'class', 'children', 'buttonVariant')
  return (
    <YearPickerPrimitive.Calendar
      data-slot="year-picker-calendar"
      class={cn(yearCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? <YearCalendarContent buttonVariant={props.buttonVariant} />}
    </YearPickerPrimitive.Calendar>
  )
}

function YearPickerPreset(props: YearPickerPresetProps) {
  const rest = omit(props, 'class')
  return (
    <YearPickerPrimitive.Preset
      data-slot="year-picker-preset"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        yearPickerPresetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function YearPickerClose(props: YearPickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <YearPickerPrimitive.Close
      data-slot="year-picker-close"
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
  YearPicker,
  YearPickerCalendar,
  YearPickerClear,
  YearPickerClose,
  YearPickerControl,
  YearPickerInput,
  YearPickerPopup,
  YearPickerPortal,
  YearPickerPositioner,
  YearPickerPreset,
  YearPickerSegment,
  YearPickerTrigger,
}
