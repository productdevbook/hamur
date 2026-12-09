<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { alertActionClassName } from '../../styles/alert.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="alert-action" :class="cn(alertActionClassName, props.class)">
    <slot />
  </div>
</template>
