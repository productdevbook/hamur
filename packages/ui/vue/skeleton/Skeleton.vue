<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { skeletonClassName } from '../../styles/skeleton.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="skeleton" :class="cn(skeletonClassName, props.class)">
    <slot />
  </div>
</template>
