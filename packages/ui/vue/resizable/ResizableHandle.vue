<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Splitter as SplitterPrimitive } from '@hamur/ui-vue/splitter'
import { resizableHandleClassName, resizableHandleGripClassName } from '../../styles/resizable.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; withHandle?: boolean }>()
</script>

<template>
  <SplitterPrimitive.Separator
    data-slot="resizable-handle"
    :class="cn(resizableHandleClassName, props.class)"
  >
    <div v-if="props.withHandle" :class="resizableHandleGripClassName" />
  </SplitterPrimitive.Separator>
</template>
