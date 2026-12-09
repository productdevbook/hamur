<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { useAttrs, useSlots } from 'vue'
import { useRender } from '@hamur/ui-vue/use-render'
import { cn } from '../../styles/utils.ts'
import { badgeVariants } from '.'

type Variant = VariantProps<typeof badgeVariants>['variant']

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: Variant
    render?: useRender.RenderProp<{ slot: string; variant: Variant }>
  }>(),
  { variant: 'default', render: undefined },
)

const attrs = useAttrs()
const slots = useSlots()

// Called while the template renders, as `useRender` must be; `state.slot` gives `data-slot`.
const element = () =>
  useRender({
    defaultTagName: 'span',
    props: { ...attrs, class: cn(badgeVariants({ variant: props.variant }), props.class) },
    render: props.render,
    state: { slot: 'badge', variant: props.variant },
    children: slots.default,
  })
</script>

<template>
  <component :is="element()" />
</template>
