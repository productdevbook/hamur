<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarMenuButtonVariants, sidebarSubmenuChevronClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

type Variants = VariantProps<typeof sidebarMenuButtonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: Variants['variant']
    size?: Variants['size']
  }>(),
  { variant: 'default', size: 'default' },
)
</script>

<template>
  <SidebarPrimitive.SubmenuTrigger
    data-sidebar="submenu-trigger"
    :data-size="size"
    :class="cn(sidebarMenuButtonVariants({ variant, size }), props.class)"
  >
    <slot />
    <!-- lucide's `ChevronRight`, inline and hidden from assistive technology. -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="sidebarSubmenuChevronClassName"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  </SidebarPrimitive.SubmenuTrigger>
</template>
