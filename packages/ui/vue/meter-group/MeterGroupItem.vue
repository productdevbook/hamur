<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-vue/meter-group'
import { meterGroupItemClassName } from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'

// `index` is declared because the Base UI part requires it.
const props = defineProps<{ class?: HTMLAttributes['class']; index: number }>()
</script>

<template>
  <MeterGroupPrimitive.Item
    :index="index"
    data-slot="meter-group-item"
    :class="cn(meterGroupItemClassName, props.class)"
  >
    <slot />
  </MeterGroupPrimitive.Item>
</template>
