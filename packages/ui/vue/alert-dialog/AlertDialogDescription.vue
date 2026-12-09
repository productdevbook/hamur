<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
import { alertDialogDescriptionClassName } from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AlertDialogPrimitive.Description
    data-slot="alert-dialog-description"
    :class="cn(alertDialogDescriptionClassName, props.class)"
  >
    <slot />
  </AlertDialogPrimitive.Description>
</template>
