<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { PasswordInput as PasswordInputPrimitive } from '@hamur/ui-vue/password-input'
import { passwordInputToggleClassName } from '../../styles/password-input.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'
import PasswordInputIndicator from './PasswordInputIndicator.vue'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'ghost', size: 'icon-xs' },
)
</script>

<template>
  <PasswordInputPrimitive.Toggle
    data-slot="password-input-toggle"
    :class="cn(buttonVariants({ variant, size }), passwordInputToggleClassName, props.class)"
  >
    <slot><PasswordInputIndicator /></slot>
  </PasswordInputPrimitive.Toggle>
</template>
