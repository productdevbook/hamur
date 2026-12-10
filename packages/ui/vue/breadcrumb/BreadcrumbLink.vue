<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Breadcrumb as BreadcrumbPrimitive } from '@hamur/ui-vue/breadcrumb'
import { breadcrumbLinkClassName } from '../../styles/breadcrumb.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BreadcrumbPrimitive.Link
    data-slot="breadcrumb-link"
    :class="cn(breadcrumbLinkClassName, props.class)"
  >
    <slot />
  </BreadcrumbPrimitive.Link>
</template>
