<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
import { alertDialogTitleClassName } from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AlertDialogPrimitive.Title
    data-slot="alert-dialog-title"
    :class="cn(alertDialogTitleClassName, props.class)"
  >
    <slot />
  </AlertDialogPrimitive.Title>
</template>
