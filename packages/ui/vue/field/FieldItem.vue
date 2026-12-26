<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'
import { fieldItemClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FieldPrimitive.Item data-slot="field-item" :class="cn(fieldItemClassName, props.class)"
  >
    <slot />
  </FieldPrimitive.Item>
</template>
