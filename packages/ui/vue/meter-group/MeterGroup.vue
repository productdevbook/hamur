<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-vue/meter-group'
import { meterGroupClassName } from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/meter-group.md, decision 55).
// The root renders only its slot, since each Indicator and Item names the index of its value.
// `value` is declared because the Base UI root requires it; every other Base UI prop falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: readonly number[] }>()
</script>

<template>
  <MeterGroupPrimitive.Root
    :value="value"
    data-slot="meter-group"
    :class="cn(meterGroupClassName, props.class)"
  >
    <slot />
  </MeterGroupPrimitive.Root>
</template>
