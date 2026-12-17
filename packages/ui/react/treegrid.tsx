'use client'

import type * as React from 'react'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-react/treegrid'
import {
  treegridBodyClassName,
  treegridCaptionClassName,
  treegridCellClassName,
  treegridCheckboxCheckClassName,
  treegridCheckboxClassName,
  treegridCheckboxIndicatorClassName,
  treegridCheckboxMinusClassName,
  treegridClassName,
  treegridColumnHeaderClassName,
  treegridEmptyClassName,
  treegridFooterClassName,
  treegridHeaderClassName,
  treegridRowClassName,
  treegridRowHeaderClassName,
  treegridRowToggleClassName,
  treegridSortAscendingClassName,
  treegridSortDescendingClassName,
  treegridSortIndicatorClassName,
  treegridSortTriggerClassName,
  treegridSortUnsortedClassName,
} from '../styles/treegrid.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from '../styles/button.ts'

// lucide's icons, inline and hidden from assistive technology.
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

function Treegrid<Item, Multiple extends boolean | undefined = false>({
  className,
  ...props
}: TreegridPrimitive.Root.Props<Item, Multiple>) {
  return (
    <TreegridPrimitive.Root
      data-slot="treegrid"
      className={cn(treegridClassName, className)}
      {...props}
    />
  )
}

function TreegridCaption({
  className,
  ...props
}: React.ComponentProps<typeof TreegridPrimitive.Caption>) {
  return (
    <TreegridPrimitive.Caption
      data-slot="treegrid-caption"
      className={cn(treegridCaptionClassName, className)}
      {...props}
    />
  )
}

function TreegridHeader({ className, ...props }: TreegridPrimitive.Header.Props) {
  return (
    <TreegridPrimitive.Header
      data-slot="treegrid-header"
      className={cn(treegridHeaderClassName, className)}
      {...props}
    />
  )
}

function TreegridBody({ className, ...props }: TreegridPrimitive.Body.Props) {
  return (
    <TreegridPrimitive.Body
      data-slot="treegrid-body"
      className={cn(treegridBodyClassName, className)}
      {...props}
    />
  )
}

function TreegridFooter({ className, ...props }: TreegridPrimitive.Footer.Props) {
  return (
    <TreegridPrimitive.Footer
      data-slot="treegrid-footer"
      className={cn(treegridFooterClassName, className)}
      {...props}
    />
  )
}

function TreegridRow({ className, ...props }: TreegridPrimitive.Row.Props) {
  return (
    <TreegridPrimitive.Row
      data-slot="treegrid-row"
      className={cn(treegridRowClassName, className)}
      {...props}
    />
  )
}

function TreegridColumnHeader({ className, ...props }: TreegridPrimitive.ColumnHeader.Props) {
  return (
    <TreegridPrimitive.ColumnHeader
      data-slot="treegrid-column-header"
      className={cn(treegridColumnHeaderClassName, className)}
      {...props}
    />
  )
}

function TreegridRowHeader({ className, ...props }: TreegridPrimitive.RowHeader.Props) {
  return (
    <TreegridPrimitive.RowHeader
      data-slot="treegrid-row-header"
      className={cn(treegridRowHeaderClassName, className)}
      {...props}
    />
  )
}

function TreegridCell({ className, ...props }: TreegridPrimitive.Cell.Props) {
  return (
    <TreegridPrimitive.Cell
      data-slot="treegrid-cell"
      className={cn(treegridCellClassName, className)}
      {...props}
    />
  )
}

function TreegridEmpty({ className, ...props }: TreegridPrimitive.Empty.Props) {
  return (
    <TreegridPrimitive.Empty
      data-slot="treegrid-empty"
      className={cn(treegridEmptyClassName, className)}
      {...props}
    />
  )
}

function TreegridRowToggle({ className, children, ...props }: TreegridPrimitive.RowToggle.Props) {
  return (
    <TreegridPrimitive.RowToggle
      data-slot="treegrid-row-toggle"
      className={cn(treegridRowToggleClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </TreegridPrimitive.RowToggle>
  )
}

function TreegridRowCheckbox({
  className,
  children,
  ...props
}: TreegridPrimitive.RowCheckbox.Props) {
  return (
    <TreegridPrimitive.RowCheckbox
      data-slot="treegrid-row-checkbox"
      className={cn(treegridCheckboxClassName, className)}
      {...props}
    >
      {children ?? <TreegridCheckboxIndicator />}
    </TreegridPrimitive.RowCheckbox>
  )
}

function TreegridSelectAllCheckbox({
  className,
  children,
  ...props
}: TreegridPrimitive.SelectAllCheckbox.Props) {
  return (
    <TreegridPrimitive.SelectAllCheckbox
      data-slot="treegrid-select-all-checkbox"
      className={cn(treegridCheckboxClassName, className)}
      {...props}
    >
      {children ?? <TreegridCheckboxIndicator />}
    </TreegridPrimitive.SelectAllCheckbox>
  )
}

function TreegridCheckboxIndicator({
  className,
  children,
  ...props
}: TreegridPrimitive.CheckboxIndicator.Props) {
  return (
    <TreegridPrimitive.CheckboxIndicator
      data-slot="treegrid-checkbox-indicator"
      className={cn(treegridCheckboxIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={treegridCheckboxCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon className={treegridCheckboxMinusClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </TreegridPrimitive.CheckboxIndicator>
  )
}

function TreegridSortTrigger({
  className,
  children,
  ...props
}: TreegridPrimitive.SortTrigger.Props) {
  return (
    <TreegridPrimitive.SortTrigger
      data-slot="treegrid-sort-trigger"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        treegridSortTriggerClassName,
        className,
      )}
      {...props}
    >
      {children}
      <TreegridSortIndicator />
    </TreegridPrimitive.SortTrigger>
  )
}

function TreegridSortIndicator({
  className,
  children,
  ...props
}: TreegridPrimitive.SortIndicator.Props) {
  return (
    <TreegridPrimitive.SortIndicator
      data-slot="treegrid-sort-indicator"
      className={cn(treegridSortIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={treegridSortUnsortedClassName}>
            <path d="m7 15 5 5 5-5" />
            <path d="m7 9 5-5 5 5" />
          </SvgIcon>
          <SvgIcon className={treegridSortAscendingClassName}>
            <path d="m5 12 7-7 7 7" />
            <path d="M12 19V5" />
          </SvgIcon>
          <SvgIcon className={treegridSortDescendingClassName}>
            <path d="M12 5v14" />
            <path d="m19 12-7 7-7-7" />
          </SvgIcon>
        </>
      )}
    </TreegridPrimitive.SortIndicator>
  )
}

export {
  Treegrid,
  TreegridBody,
  TreegridCaption,
  TreegridCell,
  TreegridCheckboxIndicator,
  TreegridColumnHeader,
  TreegridEmpty,
  TreegridFooter,
  TreegridHeader,
  TreegridRow,
  TreegridRowCheckbox,
  TreegridRowHeader,
  TreegridRowToggle,
  TreegridSelectAllCheckbox,
  TreegridSortIndicator,
  TreegridSortTrigger,
}
