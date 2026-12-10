<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagGroup as TagGroupPrimitive } from '@hamur/ui-vue/tag-group'
import { tagGroupTagClassName } from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <TagGroupPrimitive.Tag
    data-slot="tag-group-tag"
    :value="props.value"
    :class="cn(tagGroupTagClassName, props.class)"
  >
    <slot />
  </TagGroupPrimitive.Tag>
</template>
