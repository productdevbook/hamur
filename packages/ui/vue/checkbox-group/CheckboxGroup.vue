<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CheckboxGroup as CheckboxGroupPrimitive } from '@hamur/ui-vue/checkbox-group'
import { checkboxGroupClassName } from '../../styles/checkbox-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CheckboxGroupPrimitive
    data-slot="checkbox-group"
    :class="cn(checkboxGroupClassName, props.class)"
  >
    <slot />
  </CheckboxGroupPrimitive>
</template>
