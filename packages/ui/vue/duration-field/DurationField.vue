<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DurationField as DurationFieldPrimitive } from '@hamur/ui-vue/duration-field'
import { durationFieldClassName } from '../../styles/duration-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DurationFieldPrimitive.Root
    data-slot="duration-field"
    :class="cn(durationFieldClassName, props.class)"
  >
    <slot />
  </DurationFieldPrimitive.Root>
</template>
