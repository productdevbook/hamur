'use client'

import type * as React from 'react'
import { TransferList as TransferListPrimitive } from '@hamur/ui-react/transfer-list'
import type { VariantProps } from 'class-variance-authority'
import {
  transferListActionClassName,
  transferListActionIconClassName,
  transferListActionsClassName,
  transferListClassName,
  transferListEmptyClassName,
  transferListFilterClassName,
  transferListItemClassName,
  transferListItemIndicatorCheckClassName,
  transferListItemIndicatorClassName,
  transferListItemTextClassName,
  transferListLabelClassName,
  transferListListClassName,
  transferListSourceClassName,
  transferListTargetClassName,
} from '../styles/transfer-list.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>
type TransferListActionName = TransferListPrimitive.Action.Props['action']

function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

const actionIcons: Record<TransferListActionName, string[]> = {
  moveToTarget: ['m9 18 6-6-6-6'],
  moveAllToTarget: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  moveToSource: ['m15 18-6-6 6-6'],
  moveAllToSource: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  moveUp: ['m18 15-6-6-6 6'],
  moveDown: ['m6 9 6 6 6-6'],
}

function TransferList<Item>({ className, ...props }: TransferListPrimitive.Root.Props<Item>) {
  return (
    <TransferListPrimitive.Root
      data-slot="transfer-list"
      className={cn(transferListClassName, className)}
      {...props}
    />
  )
}

function TransferListSource({ className, ...props }: TransferListPrimitive.Source.Props) {
  return (
    <TransferListPrimitive.Source
      data-slot="transfer-list-source"
      className={cn(transferListSourceClassName, className)}
      {...props}
    />
  )
}

function TransferListTarget({ className, ...props }: TransferListPrimitive.Target.Props) {
  return (
    <TransferListPrimitive.Target
      data-slot="transfer-list-target"
      className={cn(transferListTargetClassName, className)}
      {...props}
    />
  )
}

function TransferListLabel({ className, ...props }: TransferListPrimitive.Label.Props) {
  return (
    <TransferListPrimitive.Label
      data-slot="transfer-list-label"
      className={cn(transferListLabelClassName, className)}
      {...props}
    />
  )
}

function TransferListFilter({ className, ...props }: TransferListPrimitive.Filter.Props) {
  return (
    <TransferListPrimitive.Filter
      data-slot="transfer-list-filter"
      className={cn(transferListFilterClassName, className)}
      {...props}
    />
  )
}

function TransferListList<Item>({ className, ...props }: TransferListPrimitive.List.Props<Item>) {
  return (
    <TransferListPrimitive.List
      data-slot="transfer-list-list"
      className={cn(transferListListClassName, className)}
      {...props}
    />
  )
}

function TransferListItem({ className, ...props }: TransferListPrimitive.Item.Props) {
  return (
    <TransferListPrimitive.Item
      data-slot="transfer-list-item"
      className={cn(transferListItemClassName, className)}
      {...props}
    />
  )
}

function TransferListItemText({ className, ...props }: TransferListPrimitive.ItemText.Props) {
  return (
    <TransferListPrimitive.ItemText
      data-slot="transfer-list-item-text"
      className={cn(transferListItemTextClassName, className)}
      {...props}
    />
  )
}

function TransferListItemIndicator({
  className,
  children,
  ...props
}: TransferListPrimitive.ItemIndicator.Props) {
  return (
    <TransferListPrimitive.ItemIndicator
      data-slot="transfer-list-item-indicator"
      className={cn(transferListItemIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={transferListItemIndicatorCheckClassName}>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </TransferListPrimitive.ItemIndicator>
  )
}

function TransferListEmpty({ className, ...props }: TransferListPrimitive.Empty.Props) {
  return (
    <TransferListPrimitive.Empty
      data-slot="transfer-list-empty"
      className={cn(transferListEmptyClassName, className)}
      {...props}
    />
  )
}

function TransferListActions({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="transfer-list-actions"
      className={cn(transferListActionsClassName, className)}
      {...props}
    />
  )
}

function TransferListAction({
  className,
  variant = 'outline',
  size = 'icon-sm',
  action,
  children,
  ...props
}: TransferListPrimitive.Action.Props & ButtonVariants) {
  return (
    <TransferListPrimitive.Action
      data-slot="transfer-list-action"
      action={action}
      className={cn(buttonVariants({ variant, size }), transferListActionClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon
          className={
            action === 'moveUp' || action === 'moveDown'
              ? undefined
              : transferListActionIconClassName
          }
        >
          {actionIcons[action].map((d) => (
            <path key={d} d={d} />
          ))}
        </SvgIcon>
      )}
    </TransferListPrimitive.Action>
  )
}

export {
  TransferList,
  TransferListAction,
  TransferListActions,
  TransferListEmpty,
  TransferListFilter,
  TransferListItem,
  TransferListItemIndicator,
  TransferListItemText,
  TransferListLabel,
  TransferListList,
  TransferListSource,
  TransferListTarget,
}
