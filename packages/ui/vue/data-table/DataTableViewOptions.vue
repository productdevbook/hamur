<script setup lang="ts">
import { h } from 'vue'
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
// columns and `visibleChange` gets the next list, in the order of `columns`.
const props = defineProps<{
  columns: readonly { value: string; label: string }[]
  visible: readonly string[]
}>()

const emit = defineEmits<{ visibleChange: [visible: string[]] }>()

const trigger = h(Button, {
  variant: 'outline',
  size: 'sm',
  class: dataTableViewOptionsTriggerClassName,
})

function toggle(value: string, checked: boolean) {
  emit(
    'visibleChange',
    props.columns
      .map((column) => column.value)
      .filter((entry) => (entry === value ? checked : props.visible.includes(entry))),
  )
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger :render="trigger">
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
    <DropdownMenuContent align="end" :class="dataTableViewOptionsContentClassName">
      <DropdownMenuGroup>
        <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          v-for="column in columns"
          :key="column.value"
          :checked="visible.includes(column.value)"
          @checked-change="(checked: boolean) => toggle(column.value, checked)"
          >{{ column.label }}</DropdownMenuCheckboxItem
        >
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
