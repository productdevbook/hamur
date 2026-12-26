import { omit, Show } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-solid/combobox'
import type {
  ComboboxChipProps,
  ComboboxChipsProps,
  ComboboxClearProps,
  ComboboxCollectionProps,
  ComboboxEmptyProps,
  ComboboxGroupLabelProps,
  ComboboxLabelProps,
  ComboboxGroupProps,
  ComboboxInputProps,
  ComboboxItemProps,
  ComboboxListProps,
  ComboboxPopupProps,
  ComboboxPositionerProps,
  ComboboxSeparatorProps,
  ComboboxTriggerProps,
  ComboboxValueProps,
} from '@hamur/ui-solid/combobox'
import {
  comboboxChipClassName,
  comboboxChipInputClassName,
  comboboxChipRemoveClassName,
  comboboxChipsClassName,
  comboboxContentClassName,
  comboboxContentPositionerClassName,
  comboboxEmptyClassName,
  comboboxIconClassName,
  comboboxInputClassName,
  comboboxInputTriggerClassName,
  comboboxItemClassName,
  comboboxItemIndicatorClassName,
  comboboxLabelClassName,
  comboboxTriggerLabelClassName,
  comboboxListClassName,
  comboboxSeparatorClassName,
  comboboxTriggerClassName,
  comboboxTriggerIconClassName,
  comboboxStatusClassName,
  comboboxRowClassName,
} from '../styles/combobox.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from './input-group.tsx'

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

function ChevronDownIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m6 9 6 6 6-6" />
    </SvgIcon>
  )
}

function CheckIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M20 6 9 17l-5-5" />
    </SvgIcon>
  )
}

function XIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </SvgIcon>
  )
}

const Combobox = ComboboxPrimitive.Root

function ComboboxValue(props: ComboboxValueProps) {
  return <ComboboxPrimitive.Value data-slot="combobox-value" {...props} />
}

function ComboboxTrigger(props: ComboboxTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <ComboboxPrimitive.Trigger
      data-slot="combobox-trigger"
      class={cn(comboboxTriggerClassName, props.class)}
      {...rest}
    >
      {props.children}
      <ChevronDownIcon class={comboboxTriggerIconClassName} />
    </ComboboxPrimitive.Trigger>
  )
}

function ComboboxClear(props: ComboboxClearProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Clear
      data-slot="combobox-clear"
      aria-label="Clear selection"
      render={(clearProps) => <InputGroupButton variant="ghost" size="icon-xs" {...clearProps} />}
      class={cn(props.class)}
      {...rest}
    >
      <XIcon class={comboboxIconClassName} />
    </ComboboxPrimitive.Clear>
  )
}

function ComboboxInput(
  props: ComboboxInputProps & {
    triggerLabel?: string
    showTrigger?: boolean
    showClear?: boolean
  },
) {
  const rest = omit(
    props,
    'class',
    'children',
    'disabled',
    'showTrigger',
    'showClear',
    'triggerLabel',
  )
  const disabled = () => props.disabled ?? false
  return (
    <InputGroup class={cn(comboboxInputClassName, props.class)}>
      <ComboboxPrimitive.Input
        data-slot="input-group-control"
        render={(inputProps) => <InputGroupInput disabled={disabled()} {...inputProps} />}
        {...rest}
      />
      <InputGroupAddon align="inline-end">
        <Show when={props.showTrigger ?? true}>
          <InputGroupButton
            size="icon-xs"
            variant="ghost"
            render={(triggerProps) => <ComboboxTrigger {...triggerProps} />}
            aria-label={props.triggerLabel ?? 'Show options'}
            data-slot="input-group-button"
            class={comboboxInputTriggerClassName}
            disabled={disabled()}
          />
        </Show>
        <Show when={props.showClear ?? false}>
          <ComboboxClear disabled={disabled()} />
        </Show>
      </InputGroupAddon>
      {props.children}
    </InputGroup>
  )
}

function ComboboxContent(
  props: ComboboxPopupProps &
    Pick<ComboboxPositionerProps, 'side' | 'align' | 'sideOffset' | 'alignOffset' | 'anchor'> & {
      positionerProps?: Pick<
        ComboboxPositionerProps,
        | 'anchor'
        | 'positionMethod'
        | 'collisionBoundary'
        | 'collisionPadding'
        | 'sticky'
        | 'arrowPadding'
        | 'disableAnchorTracking'
        | 'collisionAvoidance'
      >
    },
) {
  const rest = omit(
    props,
    'positionerProps',
    'class',
    'side',
    'sideOffset',
    'align',
    'alignOffset',
    'anchor',
  )
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        side={props.side ?? 'bottom'}
        sideOffset={props.sideOffset ?? 6}
        align={props.align ?? 'start'}
        alignOffset={props.alignOffset ?? 0}
        anchor={props.anchor}
        class={comboboxContentPositionerClassName}
        {...props.positionerProps}
      >
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          data-chips={String(!!(props.positionerProps?.anchor ?? props.anchor))}
          class={cn(comboboxContentClassName, props.class)}
          {...rest}
        />
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  )
}

function ComboboxList(props: ComboboxListProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      class={cn(comboboxListClassName, props.class)}
      {...rest}
    />
  )
}

function ComboboxItem(props: ComboboxItemProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      class={cn(comboboxItemClassName, props.class)}
      {...rest}
    >
      {props.children}
      <ComboboxPrimitive.ItemIndicator
        render={(indicatorProps) => (
          <span {...indicatorProps} class={comboboxItemIndicatorClassName} />
        )}
      >
        <CheckIcon class={comboboxIconClassName} />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  )
}

function ComboboxGroup(props: ComboboxGroupProps) {
  const rest = omit(props, 'class')
  return <ComboboxPrimitive.Group data-slot="combobox-group" class={cn(props.class)} {...rest} />
}

function ComboboxLabel(props: ComboboxGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.GroupLabel
      data-slot="combobox-label"
      class={cn(comboboxLabelClassName, props.class)}
      {...rest}
    />
  )
}

function ComboboxTriggerLabel(props: ComboboxLabelProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Label
      data-slot="combobox-trigger-label"
      class={cn(comboboxTriggerLabelClassName, props.class)}
      {...rest}
    />
  )
}

function ComboboxCollection(props: ComboboxCollectionProps) {
  return <ComboboxPrimitive.Collection data-slot="combobox-collection" {...props} />
}

function ComboboxEmpty(props: ComboboxEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      class={cn(comboboxEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function ComboboxSeparator(props: ComboboxSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Separator
      data-slot="combobox-separator"
      class={cn(comboboxSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function ComboboxChips(props: ComboboxChipsProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Chips
      data-slot="combobox-chips"
      class={cn(comboboxChipsClassName, props.class)}
      {...rest}
    />
  )
}

function ComboboxChip(
  props: ComboboxChipProps & {
    showRemove?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'showRemove')
  return (
    <ComboboxPrimitive.Chip
      data-slot="combobox-chip"
      class={cn(comboboxChipClassName, props.class)}
      {...rest}
    >
      {props.children}
      <Show when={props.showRemove ?? true}>
        <ComboboxPrimitive.ChipRemove
          render={(removeProps) => <Button variant="ghost" size="icon-xs" {...removeProps} />}
          class={comboboxChipRemoveClassName}
          data-slot="combobox-chip-remove"
          aria-label="Remove item"
        >
          <XIcon class={comboboxIconClassName} />
        </ComboboxPrimitive.ChipRemove>
      </Show>
    </ComboboxPrimitive.Chip>
  )
}

function ComboboxChipsInput(props: ComboboxInputProps) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Input
      data-slot="combobox-chip-input"
      class={cn(comboboxChipInputClassName, props.class)}
      {...rest}
    />
  )
}

// A ref object for `ComboboxContent`'s `anchor` (the chips container), as shadcn's `useRef`:
// Base UI Solid's `anchor` and `ref` take `{ current }`.
function useComboboxAnchor() {
  return { current: null as HTMLDivElement | null }
}

function ComboboxStatus(props: ComponentProps<typeof ComboboxPrimitive.Status>) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Status
      data-slot="combobox-status"
      class={cn(comboboxStatusClassName, props.class)}
      {...rest}
    />
  )
}

function ComboboxRow(props: ComponentProps<typeof ComboboxPrimitive.Row>) {
  const rest = omit(props, 'class')
  return (
    <ComboboxPrimitive.Row
      data-slot="combobox-row"
      class={cn(comboboxRowClassName, props.class)}
      {...rest}
    />
  )
}

export {
  ComboboxRow,
  ComboboxStatus,
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxGroup,
  ComboboxLabel,
  ComboboxTriggerLabel,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxSeparator,
  ComboboxChips,
  ComboboxChip,
  ComboboxChipsInput,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
}
