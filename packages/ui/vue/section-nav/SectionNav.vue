<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SectionNav as SectionNavPrimitive } from '@hamur/ui-vue/section-nav'
import { sectionNavClassName } from '../../styles/section-nav.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SectionNavPrimitive.Root data-slot="section-nav" :class="cn(sectionNavClassName, props.class)">
    <slot />
  </SectionNavPrimitive.Root>
</template>
