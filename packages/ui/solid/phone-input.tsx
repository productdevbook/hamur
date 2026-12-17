import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-solid/phone-input'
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

// No shadcn item: one name per Base UI part. The app writes the parts as the headless anatomy has them.
function PhoneInput(props: ComponentProps<typeof PhoneInputPrimitive.Root>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Root
      data-slot="phone-input"
      class={cn(phoneInputClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputTrigger(props: ComponentProps<typeof PhoneInputPrimitive.Trigger>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Trigger
      data-slot="phone-input-trigger"
      class={cn(phoneInputTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputValue(props: ComponentProps<typeof PhoneInputPrimitive.Value>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Value
      data-slot="phone-input-value"
      class={cn(phoneInputValueClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputFlag(props: ComponentProps<typeof PhoneInputPrimitive.Flag>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Flag
      data-slot="phone-input-flag"
      class={cn(phoneInputFlagClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputCallingCode(props: ComponentProps<typeof PhoneInputPrimitive.CallingCode>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.CallingCode
      data-slot="phone-input-calling-code"
      class={cn(phoneInputCallingCodeClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputIcon(props: ComponentProps<typeof PhoneInputPrimitive.Icon>) {
  const rest = omit(props, 'class', 'children')
  return (
    <PhoneInputPrimitive.Icon
      data-slot="phone-input-icon"
      class={cn(phoneInputIconClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </PhoneInputPrimitive.Icon>
  )
}

function PhoneInputInput(props: ComponentProps<typeof PhoneInputPrimitive.Input>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Input
      data-slot="phone-input-input"
      class={cn(phoneInputInputClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputPortal(props: ComponentProps<typeof PhoneInputPrimitive.Portal>) {
  return <PhoneInputPrimitive.Portal data-slot="phone-input-portal" {...props} />
}

function PhoneInputPositioner(props: ComponentProps<typeof PhoneInputPrimitive.Positioner>) {
  const rest = omit(props, 'class', 'sideOffset')
  return (
    <PhoneInputPrimitive.Positioner
      data-slot="phone-input-positioner"
      sideOffset={props.sideOffset ?? 4}
      class={cn(phoneInputPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputPopup(props: ComponentProps<typeof PhoneInputPrimitive.Popup>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Popup
      data-slot="phone-input-popup"
      class={cn(phoneInputPopupClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputSearch(props: ComponentProps<typeof PhoneInputPrimitive.Search>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Search
      data-slot="phone-input-search"
      class={cn(phoneInputSearchClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputList(props: ComponentProps<typeof PhoneInputPrimitive.List>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.List
      data-slot="phone-input-list"
      class={cn(phoneInputListClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputGroup(props: ComponentProps<typeof PhoneInputPrimitive.Group>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Group data-slot="phone-input-group" class={cn(props.class)} {...rest} />
  )
}

function PhoneInputGroupLabel(props: ComponentProps<typeof PhoneInputPrimitive.GroupLabel>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.GroupLabel
      data-slot="phone-input-group-label"
      class={cn(phoneInputGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputSeparator(props: ComponentProps<typeof PhoneInputPrimitive.Separator>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Separator
      data-slot="phone-input-separator"
      class={cn(phoneInputSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputItem(props: ComponentProps<typeof PhoneInputPrimitive.Item>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Item
      data-slot="phone-input-item"
      class={cn(phoneInputItemClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputItemIndicator(props: ComponentProps<typeof PhoneInputPrimitive.ItemIndicator>) {
  const rest = omit(props, 'class', 'children')
  return (
    <PhoneInputPrimitive.ItemIndicator
      data-slot="phone-input-item-indicator"
      class={cn(phoneInputItemIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </PhoneInputPrimitive.ItemIndicator>
  )
}

function PhoneInputEmpty(props: ComponentProps<typeof PhoneInputPrimitive.Empty>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Empty
      data-slot="phone-input-empty"
      class={cn(phoneInputEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function PhoneInputStatus(props: ComponentProps<typeof PhoneInputPrimitive.Status>) {
  const rest = omit(props, 'class')
  return (
    <PhoneInputPrimitive.Status
      data-slot="phone-input-status"
      class={cn(phoneInputStatusClassName, props.class)}
      {...rest}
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
