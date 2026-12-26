<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stories as StoriesPrimitive } from '@hamur/ui-vue/stories'
import { storiesItemClassName } from '../../styles/stories.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ index: number; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StoriesPrimitive.Item
    :index="props.index"
    data-slot="stories-item"
    :class="cn(storiesItemClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </StoriesPrimitive.Item>
</template>
