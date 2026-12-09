<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-vue/tags-input'
import { tagsInputClassName } from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/tags-input.md, decision 51).
// `v-model:value`, `v-model:input-value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagsInputPrimitive.Root data-slot="tags-input" :class="cn(tagsInputClassName, props.class)">
    <slot />
  </TagsInputPrimitive.Root>
</template>
