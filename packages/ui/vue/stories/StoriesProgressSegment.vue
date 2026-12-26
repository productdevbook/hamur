<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stories as StoriesPrimitive } from '@hamur/ui-vue/stories'
import { storiesProgressSegmentClassName } from '../../styles/stories.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ index: number; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StoriesPrimitive.ProgressSegment
    :index="props.index"
    data-slot="stories-progress-segment"
    :class="cn(storiesProgressSegmentClassName, props.class)"
  />
</template>
