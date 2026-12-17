<script lang="ts">
  import {
    dataTableViewOptionsContentClassName,
    dataTableViewOptionsTriggerClassName,
  } from '../../styles/data-table.ts'
  import { Button } from '../button'
  import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '../dropdown-menu'

  // A menu that shows or hides columns. It holds no state: `visible` lists the values of the shown
  // columns and `onVisibleChange` gets the next list, in the order of `columns`.
  let {
    columns,
    visible,
    onVisibleChange,
  }: {
    columns: readonly { value: string; label: string }[]
    visible: readonly string[]
    onVisibleChange: (visible: string[]) => void
  } = $props()

  function toggle(value: string, checked: boolean) {
    onVisibleChange(
      columns
        .map((column) => column.value)
        .filter((entry) => (entry === value ? checked : visible.includes(entry))),
    )
  }
</script>

<DropdownMenu>
  <DropdownMenuTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" size="sm" class={dataTableViewOptionsTriggerClassName} />
    {/snippet}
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
      <path d="M14 17H5" />
      <path d="M19 7h-9" />
      <circle cx="17" cy="17" r="3" />
      <circle cx="7" cy="7" r="3" />
    </svg>
    View
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end" class={dataTableViewOptionsContentClassName}>
    <DropdownMenuGroup>
      <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
      <DropdownMenuSeparator />
      {#each columns as column (column.value)}
        <DropdownMenuCheckboxItem
          checked={visible.includes(column.value)}
          onCheckedChange={(checked) => toggle(column.value, checked)}
        >
          {column.label}
        </DropdownMenuCheckboxItem>
      {/each}
    </DropdownMenuGroup>
  </DropdownMenuContent>
</DropdownMenu>
