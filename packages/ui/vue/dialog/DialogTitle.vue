<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
import { dialogTitleClassName } from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DialogPrimitive.Title data-slot="dialog-title" :class="cn(dialogTitleClassName, props.class)">
    <slot />
  </DialogPrimitive.Title>
</template>
