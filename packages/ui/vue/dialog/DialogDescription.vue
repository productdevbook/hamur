<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
import { dialogDescriptionClassName } from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DialogPrimitive.Description
    data-slot="dialog-description"
    :class="cn(dialogDescriptionClassName, props.class)"
  >
    <slot />
  </DialogPrimitive.Description>
</template>
