'use client'

import { ListDetail as ListDetailPrimitive } from '@hamur/ui-react/list-detail'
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

function ListDetail({ className, ...props }: ListDetailPrimitive.Root.Props) {
  return (
    <ListDetailPrimitive.Root
      data-slot="list-detail"
      className={
        typeof className === 'function'
          ? (state) => cn(listDetailClassName, className(state))
          : cn(listDetailClassName, className)
      }
      {...props}
    />
  )
}

function ListDetailList({ className, ...props }: ListDetailPrimitive.List.Props) {
  return (
    <ListDetailPrimitive.List
      data-slot="list-detail-list"
      className={
        typeof className === 'function'
          ? (state) => cn(listDetailListClassName, className(state))
          : cn(listDetailListClassName, className)
      }
      {...props}
    />
  )
}

function ListDetailItem({ className, ...props }: ListDetailPrimitive.Item.Props) {
  return (
    <ListDetailPrimitive.Item
      data-slot="list-detail-item"
      className={
        typeof className === 'function'
          ? (state) => cn(listDetailItemClassName, className(state))
          : cn(listDetailItemClassName, className)
      }
      {...props}
    />
  )
}

function ListDetailDetail({ className, ...props }: ListDetailPrimitive.Detail.Props) {
  return (
    <ListDetailPrimitive.Detail
      data-slot="list-detail-detail"
      className={
        typeof className === 'function'
          ? (state) => cn(listDetailDetailClassName, className(state))
          : cn(listDetailDetailClassName, className)
      }
      {...props}
    />
  )
}

function ListDetailTitle({ className, ...props }: ListDetailPrimitive.Title.Props) {
  return (
    <ListDetailPrimitive.Title
      data-slot="list-detail-title"
      className={
        typeof className === 'function'
          ? (state) => cn(listDetailTitleClassName, className(state))
          : cn(listDetailTitleClassName, className)
      }
      {...props}
    />
  )
}

function ListDetailBack({ className, ...props }: ListDetailPrimitive.Back.Props) {
  return (
    <ListDetailPrimitive.Back
      data-slot="list-detail-back"
      className={
        typeof className === 'function'
          ? (state) => cn(listDetailBackClassName, className(state))
          : cn(listDetailBackClassName, className)
      }
      {...props}
    />
  )
}

function ListDetailEmpty({ className, ...props }: ListDetailPrimitive.Empty.Props) {
  return (
    <ListDetailPrimitive.Empty
      data-slot="list-detail-empty"
      className={
        typeof className === 'function'
          ? (state) => cn(listDetailEmptyClassName, className(state))
          : cn(listDetailEmptyClassName, className)
      }
      {...props}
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
