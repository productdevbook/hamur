'use client'

import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-react/wheel-picker'
import {
  wheelPickerClassName,
  wheelPickerColumnLabelClassName,
  wheelPickerIndicatorClassName,
  wheelPickerColumnClassName,
  wheelPickerItemClassName,
} from '../styles/wheel-picker.ts'
import { cn } from '../styles/utils.ts'

function WheelPicker({ className, ...props }: WheelPickerPrimitive.Root.Props) {
  return (
    <WheelPickerPrimitive.Root
      data-slot="wheel-picker"
      className={cn(wheelPickerClassName, className)}
      {...props}
    />
  )
}

function WheelPickerColumnLabel({ className, ...props }: WheelPickerPrimitive.ColumnLabel.Props) {
  return (
    <WheelPickerPrimitive.ColumnLabel
      data-slot="wheel-picker-column-label"
      className={cn(wheelPickerColumnLabelClassName, className)}
      {...props}
    />
  )
}

function WheelPickerIndicator({ className, ...props }: WheelPickerPrimitive.Indicator.Props) {
  return (
    <WheelPickerPrimitive.Indicator
      data-slot="wheel-picker-indicator"
      className={cn(wheelPickerIndicatorClassName, className)}
      {...props}
    />
  )
}

function WheelPickerColumn({ className, ...props }: WheelPickerPrimitive.Column.Props) {
  return (
    <WheelPickerPrimitive.Column
      data-slot="wheel-picker-column"
      className={cn(wheelPickerColumnClassName, className)}
      {...props}
    />
  )
}

function WheelPickerItem({ className, ...props }: WheelPickerPrimitive.Item.Props) {
  return (
    <WheelPickerPrimitive.Item
      data-slot="wheel-picker-item"
      className={cn(wheelPickerItemClassName, className)}
      {...props}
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
