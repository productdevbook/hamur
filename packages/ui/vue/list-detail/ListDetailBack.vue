<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-vue/list-detail'
import { listDetailBackClassName } from '../../styles/list-detail.ts'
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
  <ListDetailPrimitive.Back
    data-slot="list-detail-back"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        listDetailBackClassName,
        props.class,
      )
    "
  >
    <slot />
  </ListDetailPrimitive.Back>
</template>
