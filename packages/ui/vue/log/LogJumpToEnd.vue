<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { Log as LogPrimitive } from '@hamur/ui-vue/log'
import { logJumpToEndClassName } from '../../styles/log.ts'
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
  <LogPrimitive.JumpToEnd
    data-slot="log-jump-to-end"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        logJumpToEndClassName,
        props.class,
      )
    "
  >
    <template v-if="$slots.default" #default><slot /></template>
  </LogPrimitive.JumpToEnd>
</template>
