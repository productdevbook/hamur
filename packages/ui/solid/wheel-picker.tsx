import { omit } from 'solid-js'
import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-solid/wheel-picker'
import type {
  WheelPickerRootProps,
  WheelPickerColumnLabelProps,
  WheelPickerIndicatorProps,
  WheelPickerColumnProps,
  WheelPickerItemProps,
} from '@hamur/ui-solid/wheel-picker'
import {
  wheelPickerClassName,
  wheelPickerColumnLabelClassName,
  wheelPickerIndicatorClassName,
  wheelPickerColumnClassName,
  wheelPickerItemClassName,
} from '../styles/wheel-picker.ts'
import { cn } from '../styles/utils.ts'

function WheelPicker(props: WheelPickerRootProps) {
  const rest = omit(props, 'class')
  return (
    <WheelPickerPrimitive.Root
      data-slot="wheel-picker"
      class={cn(wheelPickerClassName, props.class)}
      {...rest}
    />
  )
}

function WheelPickerColumnLabel(props: WheelPickerColumnLabelProps) {
  const rest = omit(props, 'class')
  return (
    <WheelPickerPrimitive.ColumnLabel
      data-slot="wheel-picker-column-label"
      class={cn(wheelPickerColumnLabelClassName, props.class)}
      {...rest}
    />
  )
}

function WheelPickerIndicator(props: WheelPickerIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <WheelPickerPrimitive.Indicator
      data-slot="wheel-picker-indicator"
      class={cn(wheelPickerIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function WheelPickerColumn(props: WheelPickerColumnProps) {
  const rest = omit(props, 'class')
  return (
    <WheelPickerPrimitive.Column
      data-slot="wheel-picker-column"
      class={cn(wheelPickerColumnClassName, props.class)}
      {...rest}
    />
  )
}

function WheelPickerItem(props: WheelPickerItemProps) {
  const rest = omit(props, 'class')
  return (
    <WheelPickerPrimitive.Item
      data-slot="wheel-picker-item"
      class={cn(wheelPickerItemClassName, props.class)}
      {...rest}
    />
  )
}

export {
  WheelPicker,
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
}
