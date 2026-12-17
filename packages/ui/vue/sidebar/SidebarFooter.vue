<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarFooterClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.Footer
    data-slot="sidebar-footer"
    data-sidebar="footer"
    :class="cn(sidebarFooterClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.Footer>
</template>
