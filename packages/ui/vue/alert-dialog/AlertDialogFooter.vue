<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { alertDialogFooterClassName } from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="alert-dialog-footer" :class="cn(alertDialogFooterClassName, props.class)">
    <slot />
  </div>
</template>
