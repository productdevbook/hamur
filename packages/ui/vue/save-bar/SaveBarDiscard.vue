<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SaveBar as SaveBarPrimitive } from '@hamur/ui-vue/save-bar'
import { saveBarDiscardClassName } from '../../styles/save-bar.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'outline', size: 'sm' },
)
</script>

<template>
  <SaveBarPrimitive.Discard
    data-slot="save-bar-discard"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        saveBarDiscardClassName,
        props.class,
      )
    "
  >
    <slot />
  </SaveBarPrimitive.Discard>
</template>
