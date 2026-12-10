<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
import { dialogFooterClassName } from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; showCloseButton?: boolean }>(),
  { showCloseButton: false },
)

const closeButton = h(Button, { variant: 'outline' })
</script>

<template>
  <div data-slot="dialog-footer" :class="cn(dialogFooterClassName, props.class)">
    <slot />
    <DialogPrimitive.Close v-if="showCloseButton" data-slot="button" :render="closeButton">
      Close
    </DialogPrimitive.Close>
  </div>
</template>
