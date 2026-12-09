<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Tabs as TabsPrimitive } from '@hamur/ui-vue/tabs'
import { tabsListVariants } from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof tabsListVariants>['variant']
  }>(),
  { variant: 'default' },
)
</script>

<template>
  <TabsPrimitive.List
    data-slot="tabs-list"
    :data-variant="variant"
    :class="cn(tabsListVariants({ variant }), props.class)"
  >
    <slot />
  </TabsPrimitive.List>
</template>
