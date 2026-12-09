<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagGroup as TagGroupPrimitive } from '@hamur/ui-vue/tag-group'
import { tagGroupClassName } from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/tags-input.md, decision 51).
// `v-model:value`, `@remove` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagGroupPrimitive.Root data-slot="tag-group" :class="cn(tagGroupClassName, props.class)">
    <slot />
  </TagGroupPrimitive.Root>
</template>
