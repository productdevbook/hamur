<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-vue/tags-input'
import { tagsInputTagClassName } from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: string }>()
</script>

<template>
  <TagsInputPrimitive.Tag
    data-slot="tags-input-tag"
    :value="props.value"
    :class="cn(tagsInputTagClassName, props.class)"
  >
    <slot />
  </TagsInputPrimitive.Tag>
</template>
