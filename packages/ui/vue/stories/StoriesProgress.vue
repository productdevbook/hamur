<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stories as StoriesPrimitive } from '@hamur/ui-vue/stories'
import { storiesProgressClassName } from '../../styles/stories.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StoriesPrimitive.Progress
    data-slot="stories-progress"
    :class="cn(storiesProgressClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </StoriesPrimitive.Progress>
</template>
