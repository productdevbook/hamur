<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-vue/tags-input'
import { tagsInputTagEditInputClassName } from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagsInputPrimitive.TagEditInput
    data-slot="tags-input-tag-edit-input"
    :class="cn(tagsInputTagEditInputClassName, props.class)"
  />
</template>
