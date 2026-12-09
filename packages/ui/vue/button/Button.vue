<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Button as ButtonPrimitive } from '@hamur/ui-vue/button'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '.'

const props = defineProps<{
  variant?: VariantProps<typeof buttonVariants>['variant']
  size?: VariantProps<typeof buttonVariants>['size']
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <ButtonPrimitive data-slot="button" :class="cn(buttonVariants({ variant, size }), props.class)">
    <slot />
  </ButtonPrimitive>
</template>
