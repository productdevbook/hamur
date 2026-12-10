<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListItemHandleClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.ItemHandle
    data-slot="grid-list-item-handle"
    :class="cn(gridListItemHandleClassName, props.class)"
  >
    <slot>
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
        <circle cx="9" cy="12" r="1" />
        <circle cx="9" cy="5" r="1" />
        <circle cx="9" cy="19" r="1" />
        <circle cx="15" cy="12" r="1" />
        <circle cx="15" cy="5" r="1" />
        <circle cx="15" cy="19" r="1" />
      </svg>
    </slot>
  </GridListPrimitive.ItemHandle>
</template>
