<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridCheckboxClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'
import TreegridCheckboxIndicator from './TreegridCheckboxIndicator.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.SelectAllCheckbox
    data-slot="treegrid-select-all-checkbox"
    :class="cn(treegridCheckboxClassName, props.class)"
  >
    <slot>
      <TreegridCheckboxIndicator />
    </slot>
  </TreegridPrimitive.SelectAllCheckbox>
</template>
