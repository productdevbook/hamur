<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Breadcrumb as BreadcrumbPrimitive } from '@hamur/ui-vue/breadcrumb'
import { breadcrumbPageClassName } from '../../styles/breadcrumb.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BreadcrumbPrimitive.Page
    data-slot="breadcrumb-page"
    :class="cn(breadcrumbPageClassName, props.class)"
  >
    <slot />
  </BreadcrumbPrimitive.Page>
</template>
