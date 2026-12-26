'use client'

import { SaveBar as SaveBarPrimitive } from '@hamur/ui-react/save-bar'
import {
  saveBarBarClassName,
  saveBarStatusClassName,
  saveBarSaveClassName,
  saveBarDiscardClassName,
} from '../styles/save-bar.ts'
import { cn } from '../styles/utils.ts'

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

function SaveBarSave({ className, ...props }: SaveBarPrimitive.Save.Props) {
  return (
    <SaveBarPrimitive.Save
      data-slot="save-bar-save"
      className={
        typeof className === 'function'
          ? (state) => cn(saveBarSaveClassName, className(state))
          : cn(saveBarSaveClassName, className)
      }
      {...props}
    />
  )
}

function SaveBarDiscard({ className, ...props }: SaveBarPrimitive.Discard.Props) {
  return (
    <SaveBarPrimitive.Discard
      data-slot="save-bar-discard"
      className={
        typeof className === 'function'
          ? (state) => cn(saveBarDiscardClassName, className(state))
          : cn(saveBarDiscardClassName, className)
      }
      {...props}
    />
  )
}

export { SaveBar, SaveBarBar, SaveBarStatus, SaveBarSave, SaveBarDiscard }
