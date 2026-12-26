<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SectionNav as SectionNavPrimitive } from '@hamur/ui-vue/section-nav'
import { sectionNavListClassName } from '../../styles/section-nav.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SectionNavPrimitive.List
    data-slot="section-nav-list"
    :class="cn(sectionNavListClassName, props.class)"
  >
    <slot />
  </SectionNavPrimitive.List>
</template>
