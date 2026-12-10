<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { inputGroupTextClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <span :class="cn(inputGroupTextClassName, props.class)">
    <slot />
  </span>
</template>
