<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Splitter as SplitterPrimitive } from '@hamur/ui-vue/splitter'
import { resizablePanelGroupClassName } from '../../styles/resizable.ts'
import { cn } from '../../styles/utils.ts'

// `v-model:value` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SplitterPrimitive.Root
    data-slot="resizable-panel-group"
    :class="cn(resizablePanelGroupClassName, props.class)"
  >
    <slot />
  </SplitterPrimitive.Root>
</template>
