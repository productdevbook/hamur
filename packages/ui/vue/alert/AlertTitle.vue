<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { alertTitleClassName } from '../../styles/alert.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="alert-title" :class="cn(alertTitleClassName, props.class)">
    <slot />
  </div>
</template>
