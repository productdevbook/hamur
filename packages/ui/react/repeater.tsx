'use client'

import { Repeater as RepeaterPrimitive } from '@hamur/ui-react/repeater'
import {
  repeaterClassName,
  repeaterListClassName,
  repeaterItemClassName,
  repeaterAddClassName,
  repeaterRemoveClassName,
  repeaterHandleClassName,
  repeaterMoveButtonClassName,
  repeaterUndoClassName,
} from '../styles/repeater.ts'
import { cn } from '../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function Repeater({ className, ...props }: RepeaterPrimitive.Root.Props) {
  return (
    <RepeaterPrimitive.Root
      data-slot="repeater"
      className={cn(repeaterClassName, className)}
      {...props}
    />
  )
}

function RepeaterList({ className, ...props }: RepeaterPrimitive.List.Props) {
  return (
    <RepeaterPrimitive.List
      data-slot="repeater-list"
      className={cn(repeaterListClassName, className)}
      {...props}
    />
  )
}

function RepeaterItem({ className, ...props }: RepeaterPrimitive.Item.Props) {
  return (
    <RepeaterPrimitive.Item
      data-slot="repeater-item"
      className={cn(repeaterItemClassName, className)}
      {...props}
    />
  )
}

function RepeaterAdd({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: RepeaterPrimitive.Add.Props & ButtonVariants) {
  return (
    <RepeaterPrimitive.Add
      data-slot="repeater-add"
      className={cn(buttonVariants({ variant, size }), repeaterAddClassName, className)}
      {...props}
    />
  )
}

function RepeaterRemove({
  className,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: RepeaterPrimitive.Remove.Props & ButtonVariants) {
  return (
    <RepeaterPrimitive.Remove
      data-slot="repeater-remove"
      className={cn(buttonVariants({ variant, size }), repeaterRemoveClassName, className)}
      {...props}
    />
  )
}

function RepeaterHandle({
  className,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: RepeaterPrimitive.Handle.Props & ButtonVariants) {
  return (
    <RepeaterPrimitive.Handle
      data-slot="repeater-handle"
      className={cn(buttonVariants({ variant, size }), repeaterHandleClassName, className)}
      {...props}
    />
  )
}

function RepeaterMoveButton({
  className,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: RepeaterPrimitive.MoveButton.Props & ButtonVariants) {
  return (
    <RepeaterPrimitive.MoveButton
      data-slot="repeater-move-button"
      className={cn(buttonVariants({ variant, size }), repeaterMoveButtonClassName, className)}
      {...props}
    />
  )
}

function RepeaterUndo({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: RepeaterPrimitive.Undo.Props & ButtonVariants) {
  return (
    <RepeaterPrimitive.Undo
      data-slot="repeater-undo"
      className={cn(buttonVariants({ variant, size }), repeaterUndoClassName, className)}
      {...props}
    />
  )
}

export {
  Repeater,
  RepeaterAdd,
  RepeaterHandle,
  RepeaterItem,
  RepeaterList,
  RepeaterMoveButton,
  RepeaterRemove,
  RepeaterUndo,
}
