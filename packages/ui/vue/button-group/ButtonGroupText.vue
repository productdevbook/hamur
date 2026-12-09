<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useAttrs, useSlots } from 'vue'
import { useRender } from '@hamur/ui-vue/use-render'
import { buttonGroupTextClassName } from '../../styles/button-group.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    render?: useRender.RenderProp<{ slot: string }>
  }>(),
  { render: undefined },
)

const attrs = useAttrs()
const slots = useSlots()

// Called while the template renders, as `useRender` must be; `state.slot` gives `data-slot`.
const element = () =>
  useRender({
    defaultTagName: 'div',
    props: { ...attrs, class: cn(buttonGroupTextClassName, props.class) },
    render: props.render,
    state: { slot: 'button-group-text' },
    children: slots.default,
  })
</script>

<template>
  <component :is="element()" />
</template>
