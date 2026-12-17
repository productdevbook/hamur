<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridFooterClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.Footer
    data-slot="treegrid-footer"
    :class="cn(treegridFooterClassName, props.class)"
  >
    <slot />
  </TreegridPrimitive.Footer>
</template>
