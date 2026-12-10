<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'default' },
)
</script>

<template>
  <AlertDialogPrimitive.Close
    v-slot="slotProps"
    data-slot="alert-dialog-cancel"
    :class="cn(props.class)"
    :render="h(Button, { variant, size })"
  >
    <slot v-bind="slotProps" />
  </AlertDialogPrimitive.Close>
</template>
