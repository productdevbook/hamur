import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-solid/autocomplete'
import type {
  AutocompleteArrowProps,
  AutocompleteBackdropProps,
  AutocompleteClearProps,
  AutocompleteCollectionProps,
  AutocompleteEmptyProps,
  AutocompleteGroupLabelProps,
  AutocompleteGroupProps,
  AutocompleteIconProps,
  AutocompleteInputGroupProps,
  AutocompleteInputProps,
  AutocompleteItemProps,
  AutocompleteListProps,
  AutocompletePopupProps,
  AutocompletePortalProps,
  AutocompletePositionerProps,
  AutocompleteRowProps,
  AutocompleteSeparatorProps,
  AutocompleteStatusProps,
  AutocompleteTriggerProps,
  AutocompleteValueProps,
} from '@hamur/ui-solid/autocomplete'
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

const Autocomplete = AutocompletePrimitive.Root

// `Autocomplete.Value` renders no element, so it has no `data-slot`.
function AutocompleteValue(props: AutocompleteValueProps) {
  return <AutocompletePrimitive.Value {...props} />
}

function AutocompleteTrigger(props: AutocompleteTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <AutocompletePrimitive.Trigger
      data-slot="autocomplete-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        autocompleteTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon>
            <path d="m6 9 6 6 6-6" />
          </SvgIcon>
          <span class={autocompleteTriggerLabelClassName}>Show suggestions</span>
        </>
      )}
    </AutocompletePrimitive.Trigger>
  )
}

function AutocompleteInputGroup(props: AutocompleteInputGroupProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.InputGroup
      data-slot="autocomplete-input-group"
      class={cn(autocompleteInputGroupClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteInput(props: AutocompleteInputProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Input
      data-slot="autocomplete-input"
      class={cn(autocompleteInputClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteIcon(props: AutocompleteIconProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <AutocompletePrimitive.Icon
      data-slot="autocomplete-icon"
      class={cn(autocompleteIconClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon>
            <path d="m6 9 6 6 6-6" />
          </SvgIcon>
        </>
      )}
    </AutocompletePrimitive.Icon>
  )
}

function AutocompleteClear(props: AutocompleteClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <AutocompletePrimitive.Clear
      data-slot="autocomplete-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        autocompleteClearClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
          <span class={autocompleteClearLabelClassName}>Clear</span>
        </>
      )}
    </AutocompletePrimitive.Clear>
  )
}

function AutocompleteList(props: AutocompleteListProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.List
      data-slot="autocomplete-list"
      class={cn(autocompleteListClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteStatus(props: AutocompleteStatusProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Status
      data-slot="autocomplete-status"
      class={cn(autocompleteStatusClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompletePortal(props: AutocompletePortalProps) {
  return <AutocompletePrimitive.Portal data-slot="autocomplete-portal" {...props} />
}

function AutocompleteBackdrop(props: AutocompleteBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Backdrop
      data-slot="autocomplete-backdrop"
      class={cn(autocompleteBackdropClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompletePositioner(props: AutocompletePositionerProps) {
  const rest = omit(props, 'class', 'sideOffset', 'align')
  return (
    <AutocompletePrimitive.Positioner
      data-slot="autocomplete-positioner"
      sideOffset={props.sideOffset ?? 6}
      align={props.align ?? 'start'}
      class={cn(autocompletePositionerClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompletePopup(props: AutocompletePopupProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Popup
      data-slot="autocomplete-popup"
      class={cn(autocompletePopupClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteArrow(props: AutocompleteArrowProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Arrow
      data-slot="autocomplete-arrow"
      class={cn(autocompleteArrowClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteGroup(props: AutocompleteGroupProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Group data-slot="autocomplete-group" class={cn(props.class)} {...rest} />
  )
}

function AutocompleteGroupLabel(props: AutocompleteGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.GroupLabel
      data-slot="autocomplete-group-label"
      class={cn(autocompleteGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteItem(props: AutocompleteItemProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Item
      data-slot="autocomplete-item"
      class={cn(autocompleteItemClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteRow(props: AutocompleteRowProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Row
      data-slot="autocomplete-row"
      class={cn(autocompleteRowClassName, props.class)}
      {...rest}
    />
  )
}

// `Autocomplete.Collection` renders no element, so it has no `data-slot`.
function AutocompleteCollection(props: AutocompleteCollectionProps) {
  return <AutocompletePrimitive.Collection {...props} />
}

function AutocompleteEmpty(props: AutocompleteEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Empty
      data-slot="autocomplete-empty"
      class={cn(autocompleteEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function AutocompleteSeparator(props: AutocompleteSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Separator
      data-slot="autocomplete-separator"
      class={cn(autocompleteSeparatorClassName, props.class)}
      {...rest}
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
