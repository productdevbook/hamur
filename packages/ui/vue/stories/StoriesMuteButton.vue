<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { Stories as StoriesPrimitive } from '@hamur/ui-vue/stories'
import { storiesMuteButtonClassName } from '../../styles/stories.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'icon-sm' },
)
</script>

<template>
  <StoriesPrimitive.MuteButton
    data-slot="stories-mute-button"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        storiesMuteButtonClassName,
        props.class,
      )
    "
  >
    <template v-if="$slots.default" #default><slot /></template>
  </StoriesPrimitive.MuteButton>
</template>
