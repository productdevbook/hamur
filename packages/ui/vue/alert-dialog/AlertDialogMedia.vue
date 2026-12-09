<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { alertDialogMediaClassName } from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="alert-dialog-media" :class="cn(alertDialogMediaClassName, props.class)">
    <slot />
  </div>
</template>
