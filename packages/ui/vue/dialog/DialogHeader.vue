<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { dialogHeaderClassName } from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="dialog-header" :class="cn(dialogHeaderClassName, props.class)">
    <slot />
  </div>
</template>
