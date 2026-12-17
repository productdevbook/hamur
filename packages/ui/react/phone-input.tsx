'use client'

import type * as React from 'react'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-react/phone-input'
import {
  phoneInputCallingCodeClassName,
  phoneInputClassName,
  phoneInputEmptyClassName,
  phoneInputFlagClassName,
  phoneInputGroupLabelClassName,
  phoneInputIconClassName,
  phoneInputInputClassName,
  phoneInputItemClassName,
  phoneInputItemIndicatorClassName,
  phoneInputListClassName,
  phoneInputPopupClassName,
  phoneInputPositionerClassName,
  phoneInputSearchClassName,
  phoneInputSeparatorClassName,
  phoneInputStatusClassName,
  phoneInputTriggerClassName,
  phoneInputValueClassName,
} from '../styles/phone-input.ts'
import { cn } from '../styles/utils.ts'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

// No shadcn item: one name per Base UI part. The app writes the parts as the headless anatomy has them.
function PhoneInput({ className, ...props }: PhoneInputPrimitive.Root.Props) {
  return (
    <PhoneInputPrimitive.Root
      data-slot="phone-input"
      className={cn(phoneInputClassName, className)}
      {...props}
    />
  )
}

function PhoneInputTrigger({ className, ...props }: PhoneInputPrimitive.Trigger.Props) {
  return (
    <PhoneInputPrimitive.Trigger
      data-slot="phone-input-trigger"
      className={cn(phoneInputTriggerClassName, className)}
      {...props}
    />
  )
}

function PhoneInputValue({ className, ...props }: PhoneInputPrimitive.Value.Props) {
  return (
    <PhoneInputPrimitive.Value
      data-slot="phone-input-value"
      className={cn(phoneInputValueClassName, className)}
      {...props}
    />
  )
}

function PhoneInputFlag({ className, ...props }: PhoneInputPrimitive.Flag.Props) {
  return (
    <PhoneInputPrimitive.Flag
      data-slot="phone-input-flag"
      className={cn(phoneInputFlagClassName, className)}
      {...props}
    />
  )
}

function PhoneInputCallingCode({ className, ...props }: PhoneInputPrimitive.CallingCode.Props) {
  return (
    <PhoneInputPrimitive.CallingCode
      data-slot="phone-input-calling-code"
      className={cn(phoneInputCallingCodeClassName, className)}
      {...props}
    />
  )
}

function PhoneInputIcon({ className, children, ...props }: PhoneInputPrimitive.Icon.Props) {
  return (
    <PhoneInputPrimitive.Icon
      data-slot="phone-input-icon"
      className={cn(phoneInputIconClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </PhoneInputPrimitive.Icon>
  )
}

function PhoneInputInput({ className, ...props }: PhoneInputPrimitive.Input.Props) {
  return (
    <PhoneInputPrimitive.Input
      data-slot="phone-input-input"
      className={cn(phoneInputInputClassName, className)}
      {...props}
    />
  )
}

function PhoneInputPortal({ ...props }: PhoneInputPrimitive.Portal.Props) {
  return <PhoneInputPrimitive.Portal data-slot="phone-input-portal" {...props} />
}

function PhoneInputPositioner({
  className,
  sideOffset = 4,
  ...props
}: PhoneInputPrimitive.Positioner.Props) {
  return (
    <PhoneInputPrimitive.Positioner
      data-slot="phone-input-positioner"
      sideOffset={sideOffset}
      className={cn(phoneInputPositionerClassName, className)}
      {...props}
    />
  )
}

function PhoneInputPopup({ className, ...props }: PhoneInputPrimitive.Popup.Props) {
  return (
    <PhoneInputPrimitive.Popup
      data-slot="phone-input-popup"
      className={cn(phoneInputPopupClassName, className)}
      {...props}
    />
  )
}

function PhoneInputSearch({ className, ...props }: PhoneInputPrimitive.Search.Props) {
  return (
    <PhoneInputPrimitive.Search
      data-slot="phone-input-search"
      className={cn(phoneInputSearchClassName, className)}
      {...props}
    />
  )
}

function PhoneInputList({ className, ...props }: PhoneInputPrimitive.List.Props) {
  return (
    <PhoneInputPrimitive.List
      data-slot="phone-input-list"
      className={cn(phoneInputListClassName, className)}
      {...props}
    />
  )
}

function PhoneInputGroup({ className, ...props }: PhoneInputPrimitive.Group.Props) {
  return (
    <PhoneInputPrimitive.Group data-slot="phone-input-group" className={cn(className)} {...props} />
  )
}

function PhoneInputGroupLabel({ className, ...props }: PhoneInputPrimitive.GroupLabel.Props) {
  return (
    <PhoneInputPrimitive.GroupLabel
      data-slot="phone-input-group-label"
      className={cn(phoneInputGroupLabelClassName, className)}
      {...props}
    />
  )
}

function PhoneInputSeparator({ className, ...props }: PhoneInputPrimitive.Separator.Props) {
  return (
    <PhoneInputPrimitive.Separator
      data-slot="phone-input-separator"
      className={cn(phoneInputSeparatorClassName, className)}
      {...props}
    />
  )
}

function PhoneInputItem({ className, ...props }: PhoneInputPrimitive.Item.Props) {
  return (
    <PhoneInputPrimitive.Item
      data-slot="phone-input-item"
      className={cn(phoneInputItemClassName, className)}
      {...props}
    />
  )
}

function PhoneInputItemIndicator({
  className,
  children,
  ...props
}: PhoneInputPrimitive.ItemIndicator.Props) {
  return (
    <PhoneInputPrimitive.ItemIndicator
      data-slot="phone-input-item-indicator"
      className={cn(phoneInputItemIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </PhoneInputPrimitive.ItemIndicator>
  )
}

function PhoneInputEmpty({ className, ...props }: PhoneInputPrimitive.Empty.Props) {
  return (
    <PhoneInputPrimitive.Empty
      data-slot="phone-input-empty"
      className={cn(phoneInputEmptyClassName, className)}
      {...props}
    />
  )
}

function PhoneInputStatus({ className, ...props }: PhoneInputPrimitive.Status.Props) {
  return (
    <PhoneInputPrimitive.Status
      data-slot="phone-input-status"
      className={cn(phoneInputStatusClassName, className)}
      {...props}
    />
  )
}

export {
  PhoneInput,
  PhoneInputCallingCode,
  PhoneInputEmpty,
  PhoneInputFlag,
  PhoneInputGroup,
  PhoneInputGroupLabel,
  PhoneInputIcon,
  PhoneInputInput,
  PhoneInputItem,
  PhoneInputItemIndicator,
  PhoneInputList,
  PhoneInputPopup,
  PhoneInputPortal,
  PhoneInputPositioner,
  PhoneInputSearch,
  PhoneInputSeparator,
  PhoneInputStatus,
  PhoneInputTrigger,
  PhoneInputValue,
}
