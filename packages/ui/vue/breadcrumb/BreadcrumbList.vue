<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Breadcrumb as BreadcrumbPrimitive } from '@hamur/ui-vue/breadcrumb'
import { breadcrumbListClassName } from '../../styles/breadcrumb.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BreadcrumbPrimitive.List
    data-slot="breadcrumb-list"
    :class="cn(breadcrumbListClassName, props.class)"
  >
    <slot />
  </BreadcrumbPrimitive.List>
</template>
