<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuBackClassName } from '../../styles/drill-down-menu.ts'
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
  { variant: 'ghost', size: 'sm' },
)
</script>

<template>
  <DrillDownMenuPrimitive.Back
    data-slot="drill-down-menu-level-back"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        drillDownMenuBackClassName,
        props.class,
      )
    "
  >
    <slot />
  </DrillDownMenuPrimitive.Back>
</template>
