<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableClassName, tableContainerClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

// The attributes go to the <table>, as React's `...props`; the container takes none.
defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="table-container" :class="tableContainerClassName">
    <table data-slot="table" v-bind="$attrs" :class="cn(tableClassName, props.class)">
      <slot />
    </table>
  </div>
</template>
