<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TableOfContents as TableOfContentsPrimitive } from '@hamur/ui-vue/table-of-contents'
import { tableOfContentsLinkClassName } from '../../styles/table-of-contents.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; href: string }>()
</script>

<template>
  <TableOfContentsPrimitive.Link
    :href="props.href"
    data-slot="table-of-contents-item-link"
    :class="cn(tableOfContentsLinkClassName, props.class)"
  >
    <slot />
  </TableOfContentsPrimitive.Link>
</template>
