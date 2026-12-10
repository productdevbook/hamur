<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { fieldGroupClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="field-group" :class="cn(fieldGroupClassName, props.class)">
    <slot />
  </div>
</template>
