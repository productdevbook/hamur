<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { fieldTitleClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="field-label" :class="cn(fieldTitleClassName, props.class)">
    <slot />
  </div>
</template>
