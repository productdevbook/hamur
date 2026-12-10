<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PasswordInput as PasswordInputPrimitive } from '@hamur/ui-vue/password-input'
import { passwordInputClassName } from '../../styles/password-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PasswordInputPrimitive.Root
    data-slot="password-input"
    :class="cn(passwordInputClassName, props.class)"
  >
    <slot />
  </PasswordInputPrimitive.Root>
</template>
