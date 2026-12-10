import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-solid/week-picker'
import type {
  WeekPickerCalendarProps,
  WeekPickerCloseProps,
  WeekPickerPopupProps,
  WeekPickerPortalProps,
  WeekPickerPositionerProps,
  WeekPickerTriggerProps,
  WeekPickerValueProps,
} from '@hamur/ui-solid/week-picker'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { weekCalendarClassName } from '../styles/week-calendar.ts'
import {
  weekPickerCloseClassName,
  weekPickerPopupClassName,
  weekPickerTriggerClassName,
  weekPickerValueClassName,
} from '../styles/week-picker.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'
import { WeekCalendarContent } from './week-calendar.tsx'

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

const WeekPicker = WeekPickerPrimitive.Root

function WeekPickerTrigger(props: WeekPickerTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <WeekPickerPrimitive.Trigger
      data-slot="week-picker-trigger"
      class={cn(buttonVariants({ variant: 'outline' }), weekPickerTriggerClassName, props.class)}
      {...rest}
    >
      <SvgIcon>
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <path d="M3 10h18" />
        <path d="M8 14h.01" />
        <path d="M12 14h.01" />
        <path d="M16 14h.01" />
        <path d="M8 18h.01" />
        <path d="M12 18h.01" />
        <path d="M16 18h.01" />
      </SvgIcon>
      {props.children ?? <WeekPickerValue />}
    </WeekPickerPrimitive.Trigger>
  )
}

function WeekPickerValue(props: WeekPickerValueProps) {
  const rest = omit(props, 'class')
  return (
    <WeekPickerPrimitive.Value
      data-slot="week-picker-value"
      class={cn(weekPickerValueClassName, props.class)}
      {...rest}
    />
  )
}

function WeekPickerPortal(props: WeekPickerPortalProps) {
  return <WeekPickerPrimitive.Portal {...props} />
}

function WeekPickerPositioner(props: WeekPickerPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <WeekPickerPrimitive.Positioner
      data-slot="week-picker-positioner"
      align={props.align ?? 'start'}
      sideOffset={props.sideOffset ?? 4}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function WeekPickerPopup(props: WeekPickerPopupProps) {
  const rest = omit(props, 'class')
  return (
    <WeekPickerPrimitive.Popup
      data-slot="week-picker-popup"
      class={cn(popoverContentClassName, weekPickerPopupClassName, props.class)}
      {...rest}
    />
  )
}

function WeekPickerCalendar(props: WeekPickerCalendarProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <WeekPickerPrimitive.Calendar
      data-slot="week-picker-calendar"
      class={cn(weekCalendarClassName, props.class)}
      {...rest}
    >
      {props.children ?? <WeekCalendarContent />}
    </WeekPickerPrimitive.Calendar>
  )
}

function WeekPickerClose(props: WeekPickerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <WeekPickerPrimitive.Close
      data-slot="week-picker-close"
      class={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        weekPickerCloseClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
  WeekPickerValue,
}
