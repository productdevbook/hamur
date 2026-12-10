<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useAttrs, useSlots } from 'vue'
import { useRender } from '@hamur/ui-vue/use-render'
import { attachmentTriggerClassName } from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  class?: HTMLAttributes['class']
  type?: 'button' | 'submit' | 'reset'
  render?: useRender.RenderProp<{ slot: string }>
}>()

const attrs = useAttrs()
const slots = useSlots()

// Called while the template renders, as `useRender` must be; the state gives `data-slot`. A
// `render` element keeps its own type.
const element = () =>
  useRender({
    defaultTagName: 'button',
    props: {
      ...attrs,
      type: props.render ? props.type : (props.type ?? 'button'),
      class: cn(attachmentTriggerClassName, props.class),
    },
    render: props.render,
    state: { slot: 'attachment-trigger' },
    children: slots.default,
  })
</script>

<template>
  <component :is="element()" />
</template>
