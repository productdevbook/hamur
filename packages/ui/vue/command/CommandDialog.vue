<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  commandDialogContentClassName,
  commandDialogHeaderClassName,
} from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../dialog'

// `v-model:open` and the dialog's props fall through to `Dialog`.
const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    class?: HTMLAttributes['class']
    showCloseButton?: boolean
  }>(),
  {
    title: 'Command Palette',
    description: 'Search for a command to run...',
    showCloseButton: false,
  },
)
</script>

<template>
  <Dialog>
    <DialogHeader :class="commandDialogHeaderClassName">
      <DialogTitle>{{ props.title }}</DialogTitle>
      <DialogDescription>{{ props.description }}</DialogDescription>
    </DialogHeader>
    <DialogContent
      :class="cn(commandDialogContentClassName, props.class)"
      :show-close-button="props.showCloseButton"
    >
      <slot />
    </DialogContent>
  </Dialog>
</template>
