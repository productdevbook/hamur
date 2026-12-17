import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-solid/treegrid'
import type {
  TreegridBodyProps,
  TreegridCaptionProps,
  TreegridCellProps,
  TreegridCheckboxIndicatorProps,
  TreegridColumnHeaderProps,
  TreegridEmptyProps,
  TreegridFooterProps,
  TreegridHeaderProps,
  TreegridRootProps,
  TreegridRowCheckboxProps,
  TreegridRowHeaderProps,
  TreegridRowProps,
  TreegridRowToggleProps,
  TreegridSelectAllCheckboxProps,
  TreegridSortIndicatorProps,
  TreegridSortTriggerProps,
} from '@hamur/ui-solid/treegrid'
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
import { buttonVariants } from './button.tsx'

// lucide's icons, inline and hidden from assistive technology.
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

function Treegrid<Item, Multiple extends boolean | undefined = false>(
  props: TreegridRootProps<Item, Multiple>,
) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Root
      data-slot="treegrid"
      class={cn(treegridClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridCaption(props: TreegridCaptionProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Caption
      data-slot="treegrid-caption"
      class={cn(treegridCaptionClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridHeader(props: TreegridHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Header
      data-slot="treegrid-header"
      class={cn(treegridHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridBody(props: TreegridBodyProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Body
      data-slot="treegrid-body"
      class={cn(treegridBodyClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridFooter(props: TreegridFooterProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Footer
      data-slot="treegrid-footer"
      class={cn(treegridFooterClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridRow(props: TreegridRowProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Row
      data-slot="treegrid-row"
      class={cn(treegridRowClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridColumnHeader(props: TreegridColumnHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.ColumnHeader
      data-slot="treegrid-column-header"
      class={cn(treegridColumnHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridRowHeader(props: TreegridRowHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.RowHeader
      data-slot="treegrid-row-header"
      class={cn(treegridRowHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridCell(props: TreegridCellProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Cell
      data-slot="treegrid-cell"
      class={cn(treegridCellClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridEmpty(props: TreegridEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <TreegridPrimitive.Empty
      data-slot="treegrid-empty"
      class={cn(treegridEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function TreegridRowToggle(props: TreegridRowToggleProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreegridPrimitive.RowToggle
      data-slot="treegrid-row-toggle"
      class={cn(treegridRowToggleClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </TreegridPrimitive.RowToggle>
  )
}

function TreegridRowCheckbox(props: TreegridRowCheckboxProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreegridPrimitive.RowCheckbox
      data-slot="treegrid-row-checkbox"
      class={cn(treegridCheckboxClassName, props.class)}
      {...rest}
    >
      {props.children ?? <TreegridCheckboxIndicator />}
    </TreegridPrimitive.RowCheckbox>
  )
}

function TreegridSelectAllCheckbox(props: TreegridSelectAllCheckboxProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreegridPrimitive.SelectAllCheckbox
      data-slot="treegrid-select-all-checkbox"
      class={cn(treegridCheckboxClassName, props.class)}
      {...rest}
    >
      {props.children ?? <TreegridCheckboxIndicator />}
    </TreegridPrimitive.SelectAllCheckbox>
  )
}

function TreegridCheckboxIndicator(props: TreegridCheckboxIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreegridPrimitive.CheckboxIndicator
      data-slot="treegrid-checkbox-indicator"
      class={cn(treegridCheckboxIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={treegridCheckboxCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon class={treegridCheckboxMinusClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </TreegridPrimitive.CheckboxIndicator>
  )
}

function TreegridSortTrigger(props: TreegridSortTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreegridPrimitive.SortTrigger
      data-slot="treegrid-sort-trigger"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        treegridSortTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children}
      <TreegridSortIndicator />
    </TreegridPrimitive.SortTrigger>
  )
}

function TreegridSortIndicator(props: TreegridSortIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreegridPrimitive.SortIndicator
      data-slot="treegrid-sort-indicator"
      class={cn(treegridSortIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={treegridSortUnsortedClassName}>
            <path d="m7 15 5 5 5-5" />
            <path d="m7 9 5-5 5 5" />
          </SvgIcon>
          <SvgIcon class={treegridSortAscendingClassName}>
            <path d="m5 12 7-7 7 7" />
            <path d="M12 19V5" />
          </SvgIcon>
          <SvgIcon class={treegridSortDescendingClassName}>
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
