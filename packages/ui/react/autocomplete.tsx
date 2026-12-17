'use client'

import type * as React from 'react'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-react/autocomplete'
import type { VariantProps } from 'class-variance-authority'
import {
  autocompleteArrowClassName,
  autocompleteBackdropClassName,
  autocompleteClearClassName,
  autocompleteClearLabelClassName,
  autocompleteEmptyClassName,
  autocompleteGroupLabelClassName,
  autocompleteIconClassName,
  autocompleteInputClassName,
  autocompleteInputGroupClassName,
  autocompleteItemClassName,
  autocompleteListClassName,
  autocompletePopupClassName,
  autocompletePositionerClassName,
  autocompleteRowClassName,
  autocompleteSeparatorClassName,
  autocompleteStatusClassName,
  autocompleteTriggerClassName,
  autocompleteTriggerLabelClassName,
} from '../styles/autocomplete.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part.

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

const Autocomplete = AutocompletePrimitive.Root

// `Autocomplete.Value` renders no element, so it has no `data-slot`.
function AutocompleteValue({ ...props }: AutocompletePrimitive.Value.Props) {
  return <AutocompletePrimitive.Value {...props} />
}

function AutocompleteTrigger({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: AutocompletePrimitive.Trigger.Props & ButtonVariants) {
  return (
    <AutocompletePrimitive.Trigger
      data-slot="autocomplete-trigger"
      className={cn(buttonVariants({ variant, size }), autocompleteTriggerClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon>
            <path d="m6 9 6 6 6-6" />
          </SvgIcon>
          <span className={autocompleteTriggerLabelClassName}>Show suggestions</span>
        </>
      )}
    </AutocompletePrimitive.Trigger>
  )
}

function AutocompleteInputGroup({ className, ...props }: AutocompletePrimitive.InputGroup.Props) {
  return (
    <AutocompletePrimitive.InputGroup
      data-slot="autocomplete-input-group"
      className={cn(autocompleteInputGroupClassName, className)}
      {...props}
    />
  )
}

function AutocompleteInput({ className, ...props }: AutocompletePrimitive.Input.Props) {
  return (
    <AutocompletePrimitive.Input
      data-slot="autocomplete-input"
      className={cn(autocompleteInputClassName, className)}
      {...props}
    />
  )
}

function AutocompleteIcon({ className, children, ...props }: AutocompletePrimitive.Icon.Props) {
  return (
    <AutocompletePrimitive.Icon
      data-slot="autocomplete-icon"
      className={cn(autocompleteIconClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon>
            <path d="m6 9 6 6 6-6" />
          </SvgIcon>
        </>
      )}
    </AutocompletePrimitive.Icon>
  )
}

function AutocompleteClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: AutocompletePrimitive.Clear.Props & ButtonVariants) {
  return (
    <AutocompletePrimitive.Clear
      data-slot="autocomplete-clear"
      className={cn(buttonVariants({ variant, size }), autocompleteClearClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
          <span className={autocompleteClearLabelClassName}>Clear</span>
        </>
      )}
    </AutocompletePrimitive.Clear>
  )
}

function AutocompleteList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      data-slot="autocomplete-list"
      className={cn(autocompleteListClassName, className)}
      {...props}
    />
  )
}

function AutocompleteStatus({ className, ...props }: AutocompletePrimitive.Status.Props) {
  return (
    <AutocompletePrimitive.Status
      data-slot="autocomplete-status"
      className={cn(autocompleteStatusClassName, className)}
      {...props}
    />
  )
}

function AutocompletePortal({ ...props }: AutocompletePrimitive.Portal.Props) {
  return <AutocompletePrimitive.Portal data-slot="autocomplete-portal" {...props} />
}

function AutocompleteBackdrop({ className, ...props }: AutocompletePrimitive.Backdrop.Props) {
  return (
    <AutocompletePrimitive.Backdrop
      data-slot="autocomplete-backdrop"
      className={cn(autocompleteBackdropClassName, className)}
      {...props}
    />
  )
}

function AutocompletePositioner({
  className,
  sideOffset = 6,
  align = 'start',
  ...props
}: AutocompletePrimitive.Positioner.Props) {
  return (
    <AutocompletePrimitive.Positioner
      data-slot="autocomplete-positioner"
      sideOffset={sideOffset}
      align={align}
      className={cn(autocompletePositionerClassName, className)}
      {...props}
    />
  )
}

function AutocompletePopup({ className, ...props }: AutocompletePrimitive.Popup.Props) {
  return (
    <AutocompletePrimitive.Popup
      data-slot="autocomplete-popup"
      className={cn(autocompletePopupClassName, className)}
      {...props}
    />
  )
}

function AutocompleteArrow({ className, ...props }: AutocompletePrimitive.Arrow.Props) {
  return (
    <AutocompletePrimitive.Arrow
      data-slot="autocomplete-arrow"
      className={cn(autocompleteArrowClassName, className)}
      {...props}
    />
  )
}

function AutocompleteGroup({ className, ...props }: AutocompletePrimitive.Group.Props) {
  return (
    <AutocompletePrimitive.Group
      data-slot="autocomplete-group"
      className={cn(className)}
      {...props}
    />
  )
}

function AutocompleteGroupLabel({ className, ...props }: AutocompletePrimitive.GroupLabel.Props) {
  return (
    <AutocompletePrimitive.GroupLabel
      data-slot="autocomplete-group-label"
      className={cn(autocompleteGroupLabelClassName, className)}
      {...props}
    />
  )
}

function AutocompleteItem({ className, ...props }: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      data-slot="autocomplete-item"
      className={cn(autocompleteItemClassName, className)}
      {...props}
    />
  )
}

function AutocompleteRow({ className, ...props }: AutocompletePrimitive.Row.Props) {
  return (
    <AutocompletePrimitive.Row
      data-slot="autocomplete-row"
      className={cn(autocompleteRowClassName, className)}
      {...props}
    />
  )
}

// `Autocomplete.Collection` renders no element, so it has no `data-slot`.
function AutocompleteCollection({ ...props }: AutocompletePrimitive.Collection.Props) {
  return <AutocompletePrimitive.Collection {...props} />
}

function AutocompleteEmpty({ className, ...props }: AutocompletePrimitive.Empty.Props) {
  return (
    <AutocompletePrimitive.Empty
      data-slot="autocomplete-empty"
      className={cn(autocompleteEmptyClassName, className)}
      {...props}
    />
  )
}

function AutocompleteSeparator({ className, ...props }: AutocompletePrimitive.Separator.Props) {
  return (
    <AutocompletePrimitive.Separator
      data-slot="autocomplete-separator"
      className={cn(autocompleteSeparatorClassName, className)}
      {...props}
    />
  )
}

export {
  Autocomplete,
  AutocompleteArrow,
  AutocompleteBackdrop,
  AutocompleteClear,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteIcon,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompletePortal,
  AutocompletePositioner,
  AutocompleteRow,
  AutocompleteSeparator,
  AutocompleteStatus,
  AutocompleteTrigger,
  AutocompleteValue,
}
