<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { alertDescriptionClassName } from '../../styles/alert.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="alert-description" :class="cn(alertDescriptionClassName, props.class)">
    <slot />
  </div>
</template>
