'use client'

import { SaveBar as SaveBarPrimitive } from '@hamur/ui-react/save-bar'
import {
  saveBarBarClassName,
  saveBarStatusClassName,
  saveBarSaveClassName,
  saveBarDiscardClassName,
} from '../styles/save-bar.ts'
import { cn } from '../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

const SaveBar = SaveBarPrimitive.Root

function SaveBarBar({ className, ...props }: SaveBarPrimitive.Bar.Props) {
  return (
    <SaveBarPrimitive.Bar
      data-slot="save-bar-bar"
      className={
        typeof className === 'function'
          ? (state) => cn(saveBarBarClassName, className(state))
          : cn(saveBarBarClassName, className)
      }
      {...props}
    />
  )
}

function SaveBarStatus({ className, ...props }: SaveBarPrimitive.Status.Props) {
  return (
    <SaveBarPrimitive.Status
      data-slot="save-bar-status"
      className={
        typeof className === 'function'
          ? (state) => cn(saveBarStatusClassName, className(state))
          : cn(saveBarStatusClassName, className)
      }
      {...props}
    />
  )
}

function SaveBarSave({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: SaveBarPrimitive.Save.Props & ButtonVariants) {
  return (
    <SaveBarPrimitive.Save
      data-slot="save-bar-save"
      className={
        typeof className === 'function'
          ? (state) => cn(buttonVariants({ variant, size }), saveBarSaveClassName, className(state))
          : cn(buttonVariants({ variant, size }), saveBarSaveClassName, className)
      }
      {...props}
    />
  )
}

function SaveBarDiscard({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: SaveBarPrimitive.Discard.Props & ButtonVariants) {
  return (
    <SaveBarPrimitive.Discard
      data-slot="save-bar-discard"
      className={
        typeof className === 'function'
          ? (state) =>
              cn(buttonVariants({ variant, size }), saveBarDiscardClassName, className(state))
          : cn(buttonVariants({ variant, size }), saveBarDiscardClassName, className)
      }
      {...props}
    />
  )
}

export { SaveBar, SaveBarBar, SaveBarStatus, SaveBarSave, SaveBarDiscard }
