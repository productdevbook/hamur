<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SaveBar as SaveBarPrimitive } from '@hamur/ui-vue/save-bar'
import { saveBarSaveClassName } from '../../styles/save-bar.ts'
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
  { variant: 'default', size: 'sm' },
)
</script>

<template>
  <SaveBarPrimitive.Save
    data-slot="save-bar-save"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        saveBarSaveClassName,
        props.class,
      )
    "
  >
    <slot />
  </SaveBarPrimitive.Save>
</template>
