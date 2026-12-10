<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-vue/tags-input'
import { tagsInputTagContentClassName } from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagsInputPrimitive.TagContent
    data-slot="tags-input-tag-content"
    :class="cn(tagsInputTagContentClassName, props.class)"
  >
    <slot />
  </TagsInputPrimitive.TagContent>
</template>
