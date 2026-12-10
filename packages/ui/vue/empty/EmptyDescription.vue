<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { emptyDescriptionClassName } from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="empty-description" :class="cn(emptyDescriptionClassName, props.class)">
    <slot />
  </div>
</template>
