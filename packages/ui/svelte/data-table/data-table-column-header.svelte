<script lang="ts" generics="TData extends RowData">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { Column, RowData } from '@tanstack/svelte-table'
  import {
    dataTableColumnHeaderClassName,
    dataTableColumnHeaderTriggerClassName,
  } from '../../styles/data-table.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '../dropdown-menu'
  import type { DataTableFeatures } from '.'

  // A column's header: its title, or a menu that sorts the column or hides it when it can.
  let {
    ref = $bindable(null),
    column,
    title,
    class: className,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    column: Column<DataTableFeatures, TData, any>
    title: string
  } = $props()
</script>

{#if !column.getCanSort()}
  <div bind:this={ref} data-slot="data-table-column-header" class={cn(className)} {...restProps}>
    {title}
  </div>
{:else}
  {@const sorted = column.getIsSorted()}
  <div
    bind:this={ref}
    data-slot="data-table-column-header"
    class={cn(dataTableColumnHeaderClassName, className)}
    {...restProps}
  >
    <DropdownMenu>
      <DropdownMenuTrigger>
        {#snippet render(props)}
          <Button
            {...props}
            variant="ghost"
            size="sm"
            class={dataTableColumnHeaderTriggerClassName}
          />
        {/snippet}
        <span>{title}</span>
        {#if sorted === 'desc'}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="m19 12-7 7-7-7" />
          </svg>
        {:else if sorted === 'asc'}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m5 12 7-7 7 7" />
            <path d="M12 19V5" />
          </svg>
        {:else}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m7 15 5 5 5-5" />
            <path d="m7 9 5-5 5 5" />
          </svg>
        {/if}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onclick={() => column.toggleSorting(false)}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m5 12 7-7 7 7" />
            <path d="M12 19V5" />
          </svg>
          Asc
        </DropdownMenuItem>
        <DropdownMenuItem onclick={() => column.toggleSorting(true)}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="m19 12-7 7-7-7" />
          </svg>
          Desc
        </DropdownMenuItem>
        {#if column.getCanHide()}
          <DropdownMenuSeparator />
          <DropdownMenuItem onclick={() => column.toggleVisibility(false)}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path
                d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
              />
              <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
              <path
                d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
              />
              <path d="m2 2 20 20" />
            </svg>
            Hide
          </DropdownMenuItem>
        {/if}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
{/if}
