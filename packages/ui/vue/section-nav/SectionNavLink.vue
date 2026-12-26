<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SectionNav as SectionNavPrimitive } from '@hamur/ui-vue/section-nav'
import { sectionNavLinkClassName } from '../../styles/section-nav.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SectionNavPrimitive.Link
    data-slot="section-nav-item-link"
    :class="cn(sectionNavLinkClassName, props.class)"
  >
    <slot />
  </SectionNavPrimitive.Link>
</template>
