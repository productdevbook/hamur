<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import { selectTriggerLabelClassName } from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SelectPrimitive.Label
    data-slot="select-trigger-label"
    :class="cn(selectTriggerLabelClassName, props.class)"
  >
    <slot />
  </SelectPrimitive.Label>
</template>
