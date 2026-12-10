<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-vue/tags-input'
import { tagsInputInputClassName } from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagsInputPrimitive.Input
    data-slot="tags-input-input"
    :class="cn(tagsInputInputClassName, props.class)"
  />
</template>
