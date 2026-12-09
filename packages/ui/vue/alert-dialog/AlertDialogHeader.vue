<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { alertDialogHeaderClassName } from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="alert-dialog-header" :class="cn(alertDialogHeaderClassName, props.class)">
    <slot />
  </div>
</template>
