<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import { selectGroupClassName } from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SelectPrimitive.Group data-slot="select-group" :class="cn(selectGroupClassName, props.class)">
    <slot />
  </SelectPrimitive.Group>
</template>
