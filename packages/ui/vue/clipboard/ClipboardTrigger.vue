<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Clipboard as ClipboardPrimitive } from '@hamur/ui-vue/clipboard'
import { clipboardTriggerClassName } from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'icon' },
)
</script>

<template>
  <ClipboardPrimitive.Trigger
    data-slot="clipboard-trigger"
    :class="cn(buttonVariants({ variant, size }), clipboardTriggerClassName, props.class)"
  >
    <slot />
  </ClipboardPrimitive.Trigger>
</template>
