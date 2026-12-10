<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { emptyClassName } from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="empty" :class="cn(emptyClassName, props.class)">
    <slot />
  </div>
</template>
