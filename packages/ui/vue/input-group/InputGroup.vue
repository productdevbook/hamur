<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { inputGroupClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div role="group" data-slot="input-group" :class="cn(inputGroupClassName, props.class)">
    <slot />
  </div>
</template>
