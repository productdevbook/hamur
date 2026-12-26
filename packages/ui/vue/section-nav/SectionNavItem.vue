<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SectionNav as SectionNavPrimitive } from '@hamur/ui-vue/section-nav'
import { sectionNavItemClassName } from '../../styles/section-nav.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SectionNavPrimitive.Item
    data-slot="section-nav-item"
    :class="cn(sectionNavItemClassName, props.class)"
  >
    <slot />
  </SectionNavPrimitive.Item>
</template>
