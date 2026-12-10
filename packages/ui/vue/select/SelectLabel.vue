<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import { selectLabelClassName } from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SelectPrimitive.GroupLabel
    data-slot="select-label"
    :class="cn(selectLabelClassName, props.class)"
  >
    <slot />
  </SelectPrimitive.GroupLabel>
</template>
