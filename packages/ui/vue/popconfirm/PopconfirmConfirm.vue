<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
import { popconfirmConfirmClassName } from '../../styles/popconfirm.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'default', size: 'sm' },
)
</script>

<template>
  <PopconfirmPrimitive.Confirm
    data-slot="popconfirm-confirm"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        popconfirmConfirmClassName,
        props.class,
      )
    "
  >
    <slot />
  </PopconfirmPrimitive.Confirm>
</template>
