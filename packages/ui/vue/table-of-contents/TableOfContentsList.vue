<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TableOfContents as TableOfContentsPrimitive } from '@hamur/ui-vue/table-of-contents'
import { tableOfContentsListClassName } from '../../styles/table-of-contents.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TableOfContentsPrimitive.List
    data-slot="table-of-contents-list"
    :class="cn(tableOfContentsListClassName, props.class)"
  >
    <slot />
  </TableOfContentsPrimitive.List>
</template>
