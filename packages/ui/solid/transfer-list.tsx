import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { TransferList as TransferListPrimitive } from '@hamur/ui-solid/transfer-list'
import type {
  TransferListActionProps,
  TransferListEmptyProps,
  TransferListFilterProps,
  TransferListItemIndicatorProps,
  TransferListItemProps,
  TransferListItemTextProps,
  TransferListLabelProps,
  TransferListListProps,
  TransferListRootProps,
  TransferListSourceProps,
  TransferListTargetProps,
} from '@hamur/ui-solid/transfer-list'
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
type TransferListActionName = TransferListActionProps['action']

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

const actionIcons: Record<TransferListActionName, string[]> = {
  moveToTarget: ['m9 18 6-6-6-6'],
  moveAllToTarget: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  moveToSource: ['m15 18-6-6 6-6'],
  moveAllToSource: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  moveUp: ['m18 15-6-6-6 6'],
  moveDown: ['m6 9 6 6 6-6'],
}

function TransferList(props: TransferListRootProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.Root
      data-slot="transfer-list"
      class={cn(transferListClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListSource(props: TransferListSourceProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.Source
      data-slot="transfer-list-source"
      class={cn(transferListSourceClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListTarget(props: TransferListTargetProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.Target
      data-slot="transfer-list-target"
      class={cn(transferListTargetClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListLabel(props: TransferListLabelProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.Label
      data-slot="transfer-list-label"
      class={cn(transferListLabelClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListFilter(props: TransferListFilterProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.Filter
      data-slot="transfer-list-filter"
      class={cn(transferListFilterClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListList(props: TransferListListProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.List
      data-slot="transfer-list-list"
      class={cn(transferListListClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListItem(props: TransferListItemProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.Item
      data-slot="transfer-list-item"
      class={cn(transferListItemClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListItemText(props: TransferListItemTextProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.ItemText
      data-slot="transfer-list-item-text"
      class={cn(transferListItemTextClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListItemIndicator(props: TransferListItemIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TransferListPrimitive.ItemIndicator
      data-slot="transfer-list-item-indicator"
      class={cn(transferListItemIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={transferListItemIndicatorCheckClassName}>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </TransferListPrimitive.ItemIndicator>
  )
}

function TransferListEmpty(props: TransferListEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <TransferListPrimitive.Empty
      data-slot="transfer-list-empty"
      class={cn(transferListEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListActions(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="transfer-list-actions"
      class={cn(transferListActionsClassName, props.class)}
      {...rest}
    />
  )
}

function TransferListAction(props: TransferListActionProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <TransferListPrimitive.Action
      data-slot="transfer-list-action"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        transferListActionClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon
          class={
            props.action === 'moveUp' || props.action === 'moveDown'
              ? undefined
              : transferListActionIconClassName
          }
        >
          <For each={actionIcons[props.action]}>{(d) => <path d={d} />}</For>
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
