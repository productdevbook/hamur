<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stories as StoriesPrimitive } from '@hamur/ui-vue/stories'
import { storiesViewportClassName } from '../../styles/stories.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StoriesPrimitive.Viewport
    data-slot="stories-viewport"
    :class="cn(storiesViewportClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </StoriesPrimitive.Viewport>
</template>
