<script setup lang="ts">
import { Repeater as RepeaterPrimitive } from '@hamur/ui-vue/repeater'
import { repeaterListClassName } from '../../styles/repeater.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <RepeaterPrimitive.List data-slot="repeater-list" :class="cn(repeaterListClassName, props.class)"
    ><template #item="data">
      <slot v-bind="data" /> </template
  ></RepeaterPrimitive.List>
</template>
