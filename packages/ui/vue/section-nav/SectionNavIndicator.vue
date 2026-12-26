<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SectionNav as SectionNavPrimitive } from '@hamur/ui-vue/section-nav'
import { sectionNavIndicatorClassName } from '../../styles/section-nav.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SectionNavPrimitive.Indicator
    data-slot="section-nav-indicator"
    :class="cn(sectionNavIndicatorClassName, props.class)"
  >
    <slot />
  </SectionNavPrimitive.Indicator>
</template>
