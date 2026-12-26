<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TableOfContents as TableOfContentsPrimitive } from '@hamur/ui-vue/table-of-contents'
import { tableOfContentsClassName } from '../../styles/table-of-contents.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TableOfContentsPrimitive.Root
    data-slot="table-of-contents"
    :class="cn(tableOfContentsClassName, props.class)"
  >
    <slot />
  </TableOfContentsPrimitive.Root>
</template>
