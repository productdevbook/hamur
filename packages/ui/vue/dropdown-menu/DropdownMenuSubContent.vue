<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { dropdownMenuSubContentClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'
import DropdownMenuContent from './DropdownMenuContent.vue'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    side?: 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end'
    sideOffset?: number
    align?: 'start' | 'center' | 'end'
    alignOffset?: number
  }>(),
  { side: 'right', sideOffset: 0, align: 'start', alignOffset: -3 },
)
</script>

<template>
  <DropdownMenuContent
    data-slot="dropdown-menu-sub-content"
    :class="cn(dropdownMenuSubContentClassName, props.class)"
    :align="align"
    :align-offset="alignOffset"
    :side="side"
    :side-offset="sideOffset"
  >
    <slot />
  </DropdownMenuContent>
</template>
