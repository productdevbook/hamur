import { omit } from 'solid-js'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-solid/list-detail'
import {
  type ListDetailRootProps,
  type ListDetailListProps,
  type ListDetailItemProps,
  type ListDetailDetailProps,
  type ListDetailTitleProps,
  type ListDetailBackProps,
  type ListDetailEmptyProps,
} from '@hamur/ui-solid/list-detail'
import {
  listDetailClassName,
  listDetailListClassName,
  listDetailItemClassName,
  listDetailDetailClassName,
  listDetailTitleClassName,
  listDetailBackClassName,
  listDetailEmptyClassName,
} from '../styles/list-detail.ts'
import { cn } from '../styles/utils.ts'

function ListDetail(props: ListDetailRootProps) {
  const rest = omit(props, 'class')
  return (
    <ListDetailPrimitive.Root
      data-slot="list-detail"
      class={cn(listDetailClassName, props.class)}
      {...rest}
    />
  )
}

function ListDetailList(props: ListDetailListProps) {
  const rest = omit(props, 'class')
  return (
    <ListDetailPrimitive.List
      data-slot="list-detail-list"
      class={cn(listDetailListClassName, props.class)}
      {...rest}
    />
  )
}

function ListDetailItem(props: ListDetailItemProps) {
  const rest = omit(props, 'class')
  return (
    <ListDetailPrimitive.Item
      data-slot="list-detail-item"
      class={cn(listDetailItemClassName, props.class)}
      {...rest}
    />
  )
}

function ListDetailDetail(props: ListDetailDetailProps) {
  const rest = omit(props, 'class')
  return (
    <ListDetailPrimitive.Detail
      data-slot="list-detail-detail"
      class={cn(listDetailDetailClassName, props.class)}
      {...rest}
    />
  )
}

function ListDetailTitle(props: ListDetailTitleProps) {
  const rest = omit(props, 'class')
  return (
    <ListDetailPrimitive.Title
      data-slot="list-detail-title"
      class={cn(listDetailTitleClassName, props.class)}
      {...rest}
    />
  )
}

function ListDetailBack(props: ListDetailBackProps) {
  const rest = omit(props, 'class')
  return (
    <ListDetailPrimitive.Back
      data-slot="list-detail-back"
      class={cn(listDetailBackClassName, props.class)}
      {...rest}
    />
  )
}

function ListDetailEmpty(props: ListDetailEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <ListDetailPrimitive.Empty
      data-slot="list-detail-empty"
      class={cn(listDetailEmptyClassName, props.class)}
      {...rest}
    />
  )
}

export {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
  ListDetailEmpty,
}
