import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import {
  tableBodyClassName,
  tableCaptionClassName,
  tableCellClassName,
  tableClassName,
  tableContainerClassName,
  tableFooterClassName,
  tableHeadClassName,
  tableHeaderClassName,
  tableRowClassName,
} from '../styles/table.ts'
import { cn } from '../styles/utils.ts'

function Table(props: ComponentProps<'table'>) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="table-container" class={tableContainerClassName}>
      <table data-slot="table" class={cn(tableClassName, props.class)} {...rest} />
    </div>
  )
}

function TableHeader(props: ComponentProps<'thead'>) {
  const rest = omit(props, 'class')
  return <thead data-slot="table-header" class={cn(tableHeaderClassName, props.class)} {...rest} />
}

function TableBody(props: ComponentProps<'tbody'>) {
  const rest = omit(props, 'class')
  return <tbody data-slot="table-body" class={cn(tableBodyClassName, props.class)} {...rest} />
}

function TableFooter(props: ComponentProps<'tfoot'>) {
  const rest = omit(props, 'class')
  return <tfoot data-slot="table-footer" class={cn(tableFooterClassName, props.class)} {...rest} />
}

function TableRow(props: ComponentProps<'tr'>) {
  const rest = omit(props, 'class')
  return <tr data-slot="table-row" class={cn(tableRowClassName, props.class)} {...rest} />
}

function TableHead(props: ComponentProps<'th'>) {
  const rest = omit(props, 'class')
  return <th data-slot="table-head" class={cn(tableHeadClassName, props.class)} {...rest} />
}

function TableCell(props: ComponentProps<'td'>) {
  const rest = omit(props, 'class')
  return <td data-slot="table-cell" class={cn(tableCellClassName, props.class)} {...rest} />
}

function TableCaption(props: ComponentProps<'caption'>) {
  const rest = omit(props, 'class')
  return (
    <caption data-slot="table-caption" class={cn(tableCaptionClassName, props.class)} {...rest} />
  )
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
