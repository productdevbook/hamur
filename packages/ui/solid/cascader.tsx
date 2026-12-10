import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Cascader as CascaderPrimitive } from '@hamur/ui-solid/cascader'
import type {
  CascaderArrowProps,
  CascaderBackdropProps,
  CascaderClearProps,
  CascaderColumnProps,
  CascaderColumnsProps,
  CascaderEmptyProps,
  CascaderIconProps,
  CascaderInputProps,
  CascaderItemProps,
  CascaderItemIconProps,
  CascaderItemIndicatorProps,
  CascaderItemTextProps,
  CascaderLabelProps,
  CascaderPopupProps,
  CascaderPortalProps,
  CascaderPositionerProps,
  CascaderStatusProps,
  CascaderTriggerProps,
  CascaderValueProps,
} from '@hamur/ui-solid/cascader'
import type { VariantProps } from 'class-variance-authority'
import {
  cascaderArrowClassName,
  cascaderBackdropClassName,
  cascaderClearClassName,
  cascaderColumnClassName,
  cascaderColumnsClassName,
  cascaderEmptyClassName,
  cascaderIconClassName,
  cascaderInputClassName,
  cascaderItemClassName,
  cascaderItemIconClassName,
  cascaderItemIndicatorCheckClassName,
  cascaderItemIndicatorClassName,
  cascaderItemIndicatorMixedClassName,
  cascaderItemTextClassName,
  cascaderLabelClassName,
  cascaderPopupClassName,
  cascaderPositionerClassName,
  cascaderStatusClassName,
  cascaderTriggerClassName,
  cascaderValueClassName,
} from '../styles/cascader.ts'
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

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `Portal` > `Positioner` > `Popup`, as the headless anatomy has it, or the Columns alone inline.
const Cascader = CascaderPrimitive.Root

function CascaderLabel(props: CascaderLabelProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Label
      data-slot="cascader-label"
      class={cn(cascaderLabelClassName, props.class)}
      {...rest}
    />
  )
}

/** `select`'s trigger: its content, then the chevron as the Base UI icon. */
function CascaderTrigger(props: CascaderTriggerProps & { size?: 'sm' | 'default' }) {
  const rest = omit(props, 'class', 'size', 'children')
  return (
    <CascaderPrimitive.Trigger
      data-slot="cascader-trigger"
      data-size={props.size ?? 'default'}
      class={cn(cascaderTriggerClassName, props.class)}
      {...rest}
    >
      {props.children}
      <CascaderIcon />
    </CascaderPrimitive.Trigger>
  )
}

function CascaderValue(props: CascaderValueProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Value
      data-slot="cascader-value"
      class={cn(cascaderValueClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderIcon(props: CascaderIconProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <CascaderPrimitive.Icon
      data-slot="cascader-icon"
      class={cn(cascaderIconClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </CascaderPrimitive.Icon>
  )
}

/** A ghost icon button with lucide's X, named "Clear" as Base UI names it without content. */
function CascaderClear(props: CascaderClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <CascaderPrimitive.Clear
      data-slot="cascader-clear"
      aria-label={props.children == null ? 'Clear' : undefined}
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        cascaderClearClassName,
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
    </CascaderPrimitive.Clear>
  )
}

function CascaderPortal(props: CascaderPortalProps) {
  return <CascaderPrimitive.Portal data-slot="cascader-portal" {...props} />
}

function CascaderBackdrop(props: CascaderBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Backdrop
      data-slot="cascader-backdrop"
      class={cn(cascaderBackdropClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderPositioner(props: CascaderPositionerProps) {
  const rest = omit(props, 'class', 'sideOffset')
  return (
    <CascaderPrimitive.Positioner
      data-slot="cascader-positioner"
      sideOffset={props.sideOffset ?? 4}
      class={cn(cascaderPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderPopup(props: CascaderPopupProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Popup
      data-slot="cascader-popup"
      class={cn(cascaderPopupClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderArrow(props: CascaderArrowProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Arrow
      data-slot="cascader-arrow"
      class={cn(cascaderArrowClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderInput(props: CascaderInputProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Input
      data-slot="cascader-input"
      class={cn(cascaderInputClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderColumns(props: CascaderColumnsProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Columns
      data-slot="cascader-columns"
      class={cn(cascaderColumnsClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderColumn(props: CascaderColumnProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Column
      data-slot="cascader-column"
      class={cn(cascaderColumnClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderItem(props: CascaderItemProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Item
      data-slot="cascader-item"
      class={cn(cascaderItemClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderItemText(props: CascaderItemTextProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.ItemText
      data-slot="cascader-item-text"
      class={cn(cascaderItemTextClassName, props.class)}
      {...rest}
    />
  )
}

/** lucide's Check while selected or checked, its Minus while mixed. */
function CascaderItemIndicator(props: CascaderItemIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <CascaderPrimitive.ItemIndicator
      data-slot="cascader-item-indicator"
      class={cn(cascaderItemIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={cascaderItemIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon class={cascaderItemIndicatorMixedClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </CascaderPrimitive.ItemIndicator>
  )
}

/** A parent's lucide Chevron Right; Base UI renders it for parents only. */
function CascaderItemIcon(props: CascaderItemIconProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <CascaderPrimitive.ItemIcon
      data-slot="cascader-item-icon"
      class={cn(cascaderItemIconClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </CascaderPrimitive.ItemIcon>
  )
}

function CascaderEmpty(props: CascaderEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Empty
      data-slot="cascader-empty"
      class={cn(cascaderEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function CascaderStatus(props: CascaderStatusProps) {
  const rest = omit(props, 'class')
  return (
    <CascaderPrimitive.Status
      data-slot="cascader-status"
      class={cn(cascaderStatusClassName, props.class)}
      {...rest}
    />
  )
}

export {
  Cascader,
  CascaderArrow,
  CascaderBackdrop,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderEmpty,
  CascaderIcon,
  CascaderInput,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderPopup,
  CascaderPortal,
  CascaderPositioner,
  CascaderStatus,
  CascaderTrigger,
  CascaderValue,
}
