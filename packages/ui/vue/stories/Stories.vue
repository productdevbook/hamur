<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stories as StoriesPrimitive } from '@hamur/ui-vue/stories'
import { storiesClassName } from '../../styles/stories.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ count: number; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StoriesPrimitive.Root
    :count="props.count"
    data-slot="stories"
    :class="cn(storiesClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </StoriesPrimitive.Root>
</template>
