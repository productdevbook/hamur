<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagGroup as TagGroupPrimitive } from '@hamur/ui-vue/tag-group'
import { tagGroupEmptyClassName } from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagGroupPrimitive.Empty
    data-slot="tag-group-empty"
    :class="cn(tagGroupEmptyClassName, props.class)"
  >
    <slot />
  </TagGroupPrimitive.Empty>
</template>
