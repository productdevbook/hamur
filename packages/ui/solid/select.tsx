import { omit } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Select as SelectPrimitive } from '@hamur/ui-solid/select'
import type {
  SelectGroupLabelProps,
  SelectLabelProps,
  SelectGroupProps,
  SelectItemProps,
  SelectPopupProps,
  SelectPositionerProps,
  SelectScrollDownArrowProps,
  SelectScrollUpArrowProps,
  SelectSeparatorProps,
  SelectTriggerProps,
  SelectValueProps,
} from '@hamur/ui-solid/select'
import {
  selectContentClassName,
  selectContentPositionerClassName,
  selectGroupClassName,
  selectIconClassName,
  selectItemClassName,
  selectItemIndicatorClassName,
  selectItemTextClassName,
  selectLabelClassName,
  selectTriggerLabelClassName,
  selectScrollDownButtonClassName,
  selectScrollUpButtonClassName,
  selectSeparatorClassName,
  selectTriggerClassName,
  selectTriggerIconClassName,
  selectValueClassName,
} from '../styles/select.ts'
import { cn } from '../styles/utils.ts'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309). Each
// passes its props to the `<svg>`, so a Base UI part can render it (`SelectPrimitive.Icon`).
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

function ChevronUpIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m18 15-6-6-6 6" />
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

const Select = SelectPrimitive.Root

function SelectGroup(props: SelectGroupProps) {
  const rest = omit(props, 'class')
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      class={cn(selectGroupClassName, props.class)}
      {...rest}
    />
  )
}

function SelectValue(props: SelectValueProps) {
  const rest = omit(props, 'class')
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      class={cn(selectValueClassName, props.class)}
      {...rest}
    />
  )
}

function SelectTrigger(
  props: SelectTriggerProps & {
    size?: 'sm' | 'default'
  },
) {
  const rest = omit(props, 'class', 'size', 'children')
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={props.size ?? 'default'}
      class={cn(selectTriggerClassName, props.class)}
      {...rest}
    >
      {props.children}
      <SelectPrimitive.Icon
        render={(iconProps) => (
          <ChevronDownIcon {...iconProps} class={selectTriggerIconClassName} />
        )}
      />
    </SelectPrimitive.Trigger>
  )
}

// The popup's and the item's children go into another part, so they are elements, not functions of
// the part's state.
function SelectContent(
  props: Omit<SelectPopupProps, 'children'> & { children?: JSX.Element } & Pick<
      SelectPositionerProps,
      'align' | 'alignOffset' | 'side' | 'sideOffset' | 'alignItemWithTrigger'
    > & {
      positionerProps?: Pick<
        SelectPositionerProps,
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
    'children',
    'side',
    'sideOffset',
    'align',
    'alignOffset',
    'alignItemWithTrigger',
  )
  const alignItemWithTrigger = () => props.alignItemWithTrigger ?? true
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side={props.side ?? 'bottom'}
        sideOffset={props.sideOffset ?? 4}
        align={props.align ?? 'center'}
        alignOffset={props.alignOffset ?? 0}
        alignItemWithTrigger={alignItemWithTrigger()}
        class={selectContentPositionerClassName}
        {...props.positionerProps}
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          data-align-trigger={String(alignItemWithTrigger())}
          class={cn(selectContentClassName, props.class)}
          {...rest}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List>{props.children}</SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel(props: SelectGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      class={cn(selectLabelClassName, props.class)}
      {...rest}
    />
  )
}

function SelectTriggerLabel(props: SelectLabelProps) {
  const rest = omit(props, 'class')
  return (
    <SelectPrimitive.Label
      data-slot="select-trigger-label"
      class={cn(selectTriggerLabelClassName, props.class)}
      {...rest}
    />
  )
}

function SelectItem(props: Omit<SelectItemProps, 'children'> & { children?: JSX.Element }) {
  const rest = omit(props, 'class', 'children')
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      class={cn(selectItemClassName, props.class)}
      {...rest}
    >
      <SelectPrimitive.ItemText class={selectItemTextClassName}>
        {props.children}
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator
        render={(indicatorProps) => (
          <span {...indicatorProps} class={selectItemIndicatorClassName} />
        )}
      >
        <CheckIcon class={selectIconClassName} />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator(props: SelectSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      class={cn(selectSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function SelectScrollUpButton(props: SelectScrollUpArrowProps) {
  const rest = omit(props, 'class')
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      class={cn(selectScrollUpButtonClassName, props.class)}
      {...rest}
    >
      <ChevronUpIcon />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton(props: SelectScrollDownArrowProps) {
  const rest = omit(props, 'class')
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      class={cn(selectScrollDownButtonClassName, props.class)}
      {...rest}
    >
      <ChevronDownIcon />
    </SelectPrimitive.ScrollDownArrow>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTriggerLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
