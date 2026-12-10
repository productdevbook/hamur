<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { fieldContentClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="field-content" :class="cn(fieldContentClassName, props.class)">
    <slot />
  </div>
</template>
