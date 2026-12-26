import { omit } from 'solid-js'
import { Repeater as RepeaterPrimitive } from '@hamur/ui-solid/repeater'
import type {
  RepeaterRootProps,
  RepeaterListProps,
  RepeaterItemProps,
  RepeaterAddProps,
  RepeaterRemoveProps,
  RepeaterHandleProps,
  RepeaterMoveButtonProps,
  RepeaterUndoProps,
} from '@hamur/ui-solid/repeater'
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

function Repeater(props: RepeaterRootProps) {
  const rest = omit(props, 'class')
  return (
    <RepeaterPrimitive.Root
      data-slot="repeater"
      class={cn(repeaterClassName, props.class)}
      {...rest}
    />
  )
}

function RepeaterList(props: RepeaterListProps) {
  const rest = omit(props, 'class')
  return (
    <RepeaterPrimitive.List
      data-slot="repeater-list"
      class={cn(repeaterListClassName, props.class)}
      {...rest}
    />
  )
}

function RepeaterItem(props: RepeaterItemProps) {
  const rest = omit(props, 'class')
  return (
    <RepeaterPrimitive.Item
      data-slot="repeater-item"
      class={cn(repeaterItemClassName, props.class)}
      {...rest}
    />
  )
}

function RepeaterAdd(props: RepeaterAddProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <RepeaterPrimitive.Add
      data-slot="repeater-add"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        repeaterAddClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function RepeaterRemove(props: RepeaterRemoveProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <RepeaterPrimitive.Remove
      data-slot="repeater-remove"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        repeaterRemoveClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function RepeaterHandle(props: RepeaterHandleProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <RepeaterPrimitive.Handle
      data-slot="repeater-handle"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        repeaterHandleClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function RepeaterMoveButton(props: RepeaterMoveButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <RepeaterPrimitive.MoveButton
      data-slot="repeater-move-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        repeaterMoveButtonClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function RepeaterUndo(props: RepeaterUndoProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <RepeaterPrimitive.Undo
      data-slot="repeater-undo"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        repeaterUndoClassName,
        props.class,
      )}
      {...rest}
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
