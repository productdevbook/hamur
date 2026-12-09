<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Breadcrumb as BreadcrumbPrimitive } from '@hamur/ui-vue/breadcrumb'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BreadcrumbPrimitive.Root aria-label="breadcrumb" data-slot="breadcrumb" :class="cn(props.class)">
    <slot />
  </BreadcrumbPrimitive.Root>
</template>
