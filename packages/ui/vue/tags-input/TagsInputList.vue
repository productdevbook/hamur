<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-vue/tags-input'
import { tagsInputListClassName } from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagsInputPrimitive.List
    data-slot="tags-input-list"
    :class="cn(tagsInputListClassName, props.class)"
  >
    <slot />
  </TagsInputPrimitive.List>
</template>
