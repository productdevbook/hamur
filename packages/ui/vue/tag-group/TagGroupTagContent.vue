<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TagGroup as TagGroupPrimitive } from '@hamur/ui-vue/tag-group'
import { tagGroupTagCheckClassName, tagGroupTagContentClassName } from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TagGroupPrimitive.TagContent
    data-slot="tag-group-tag-content"
    :class="cn(tagGroupTagContentClassName, props.class)"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="tagGroupTagCheckClassName"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
    <slot />
  </TagGroupPrimitive.TagContent>
</template>
