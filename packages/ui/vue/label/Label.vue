<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { labelClassName } from '../../styles/label.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <label data-slot="label" :class="cn(labelClassName, props.class)">
    <slot />
  </label>
</template>
