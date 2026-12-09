<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PasswordInput as PasswordInputPrimitive } from '@hamur/ui-vue/password-input'
import { passwordInputInputClassName } from '../../styles/password-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PasswordInputPrimitive.Input
    data-slot="password-input-input"
    :class="cn(passwordInputInputClassName, props.class)"
  />
</template>
