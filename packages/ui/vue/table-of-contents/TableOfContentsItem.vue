<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TableOfContents as TableOfContentsPrimitive } from '@hamur/ui-vue/table-of-contents'
import { tableOfContentsItemClassName } from '../../styles/table-of-contents.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TableOfContentsPrimitive.Item
    data-slot="table-of-contents-item"
    :class="cn(tableOfContentsItemClassName, props.class)"
  >
    <slot />
  </TableOfContentsPrimitive.Item>
</template>
