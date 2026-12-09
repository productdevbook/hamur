<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useAttrs, useSlots } from 'vue'
import { useRender } from '@hamur/ui-vue/use-render'
import { sidebarMenuSubButtonClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    size?: 'sm' | 'md'
    isActive?: boolean
    render?: useRender.RenderProp<{
      slot: string
      sidebar: string
      size: 'sm' | 'md'
      active: boolean
    }>
  }>(),
  { size: 'md', isActive: false, render: undefined },
)

const attrs = useAttrs()
const slots = useSlots()

// Called while the template renders, as `useRender` must be; the state gives `data-slot`,
// `data-sidebar`, `data-size` and `data-active`.
const element = () =>
  useRender({
    defaultTagName: 'a',
    props: { ...attrs, class: cn(sidebarMenuSubButtonClassName, props.class) },
    render: props.render,
    state: {
      slot: 'sidebar-menu-sub-button',
      sidebar: 'menu-sub-button',
      size: props.size,
      active: props.isActive,
    },
    children: slots.default,
  })
</script>

<template>
  <component :is="element()" />
</template>
