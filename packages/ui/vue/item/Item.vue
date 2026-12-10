<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { useAttrs, useSlots } from 'vue'
import { useRender } from '@hamur/ui-vue/use-render'
import { itemVariants } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

type Variants = VariantProps<typeof itemVariants>

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: Variants['variant']
    size?: Variants['size']
    render?: useRender.RenderProp<{
      slot: string
      variant: Variants['variant']
      size: Variants['size']
    }>
  }>(),
  { variant: 'default', size: 'default', render: undefined },
)

const attrs = useAttrs()
const slots = useSlots()

// Called while the template renders, as `useRender` must be; the state gives `data-slot`,
// `data-variant` and `data-size`.
const element = () =>
  useRender({
    defaultTagName: 'div',
    props: {
      ...attrs,
      class: cn(itemVariants({ variant: props.variant, size: props.size }), props.class),
    },
    render: props.render,
    state: { slot: 'item', variant: props.variant, size: props.size },
    children: slots.default,
  })
</script>

<template>
  <component :is="element()" />
</template>
