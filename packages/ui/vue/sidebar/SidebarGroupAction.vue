<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useAttrs, useSlots } from 'vue'
import { useRender } from '@hamur/ui-vue/use-render'
import { sidebarGroupActionClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    render?: useRender.RenderProp<{ slot: string; sidebar: string }>
  }>(),
  { render: undefined },
)

const attrs = useAttrs()
const slots = useSlots()

// Called while the template renders, as `useRender` must be; the state gives `data-slot` and
// `data-sidebar`.
const element = () =>
  useRender({
    defaultTagName: 'button',
    props: { ...attrs, class: cn(sidebarGroupActionClassName, props.class) },
    render: props.render,
    state: { slot: 'sidebar-group-action', sidebar: 'group-action' },
    children: slots.default,
  })
</script>

<template>
  <component :is="element()" />
</template>
